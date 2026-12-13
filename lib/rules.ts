import type { Field, Item, Priority, Status, VagueFlag } from "./types";
import { CORE_FIELDS } from "./types";
import { overlaps } from "./verify";

type RawItem = Omit<Item, "id" | "source">;

const MONTHS = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const NUM_WORD = "one|two|three|four|five|six|seven|eight|nine|ten|\\d+";

const DATE_RES: RegExp[] = [
  new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?(?:${MONTHS})\\b(?:,?\\s+\\d{4})?`, "i"),
  new RegExp(`\\b(?:${MONTHS})\\s+\\d{1,2}(?:st|nd|rd|th)?\\b(?:,?\\s+\\d{4})?`, "i"),
  /\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/,
  /\b\d{1,2}-\d{1,2}-\d{2,4}\b/,
  /\b\d{1,2}\.\d{1,2}\.\d{2,4}\b/,
  /\b(?:by|before|on|until|till)\s+(?:this\s+|next\s+)?(?:mon|tues?|wednes|thurs?|fri|satur|sun)day\b/i,
  new RegExp(`\\b(?:within|in|after)\\s+(?:${NUM_WORD})\\s+(?:day|week|month)s?\\b`, "i"),
  /\b(?:tomorrow|tonight|next\s+(?:week|month|monday|tuesday|wednesday|thursday|friday)|end\s+of\s+(?:the\s+)?(?:week|month|year)|this\s+(?:week|weekend|month))\b/i,
];

const BUDGET_RES: RegExp[] = [
  /(?:₹|rs\.?|inr|\$|usd|eur|€)\s?\d[\d,]*(?:\.\d+)?\s?(?:k|lakh|lakhs|lac|crore|cr|thousand)?\b/i,
  /\b\d[\d,]*(?:\.\d+)?\s?(?:k|lakh|lakhs|lac|thousand|rupees|rs|inr|usd|dollars)\b/i,
  /\bbudget\b[^\d.\n]{0,25}\d[\d,]{2,}(?:\.\d+)?/i,
];

const PROJECT_TYPES: { type: string; re: RegExp; nice: string }[] = [
  { type: "website", nice: "Website", re: /\b(?:web\s?site|web\s?page|landing\s+page|portfolio\s+site|online\s+store|e-?commerce\s+(?:site|store|website)|site)\b/i },
  { type: "app", nice: "App", re: /\b(?:mobile\s+app|android\s+app|ios\s+app|web\s+app|app|application|software|portal|dashboard)\b/i },
  { type: "logo", nice: "Logo / branding", re: /\b(?:logo|branding|brand\s+identity|brand\s+kit)\b/i },
  { type: "social", nice: "Social media content", re: /\b(?:instagram|social\s+media|facebook|linkedin|youtube)\s*(?:posts?|reels?|creatives?|kit|content)\b|\b(?:posts|reels)\b/i },
  { type: "video", nice: "Video", re: /\b(?:video|reel|animation|promo)\b/i },
  { type: "print", nice: "Poster / print design", re: /\b(?:poster|flyer|brochure|banner|pamphlet|menu\s+card)\b/i },
];

const STOP = new Set(["quickly","asap","with","and","that","which","to","in","by","before","within","should","must","need","needs","want","wants","please","who","where","so","but","because","it","its","for","of","on","at","is","are","be","soon","urgent","very","also","as","we","i","you","our","my"]);

const PAGE_RE = /\b(?:(?:our|my|the|a|your)\s+)?(home\s?page|home|about\s+us|about|contact\s+us|contact|menu|blog|gallery|portfolio|services|testimonials|faq|team|careers|shop|store|products?)\b/gi;

interface FeatureDef { re: RegExp; label: string; status: Status; question: string; priority: Priority }
const FEATURES: FeatureDef[] = [
  { re: /\b(?:online\s+order(?:s|ing)?|order(?:s|ing)?\s+online|orders?\s+(?:through|via|on)\s+(?:the\s+)?(?:site|website|app|whatsapp))\b/i, label: "Online ordering", status: "unclear", priority: "high", question: "How should ordering work - pay online, pay on delivery/pickup, or just send the order by WhatsApp? Do you need an admin view for orders?" },
  { re: /\b(?:payments?|pay\s+online|payment\s+gateway|razorpay|stripe|paytm|upi)\b/i, label: "Online payments", status: "unclear", priority: "high", question: "Which payment methods do you need (UPI, cards, cash on delivery) and which gateway should we use?" },
  { re: /\b(?:log\s?in|sign\s?up|user\s+accounts?|registration|accounts?)\b/i, label: "User accounts / login", status: "unclear", priority: "medium", question: "Who needs to log in (customers, staff, admin) and how - email, phone OTP or Google sign-in?" },
  { re: /\b(?:booking|appointments?|reservations?|schedul(?:e|ing))\b/i, label: "Booking / appointments", status: "unclear", priority: "high", question: "What exactly can be booked, and how are available time slots managed and confirmed?" },
  { re: /\b(?:admin\s+(?:panel|dashboard)|cms|dashboard|manage\s+(?:content|products|orders))\b/i, label: "Admin / content management", status: "unclear", priority: "medium", question: "Who will update content after launch, and how often?" },
  { re: /\b(?:chat\s?bot|live\s+chat|chat|whatsapp)\b/i, label: "Chat / WhatsApp integration", status: "unclear", priority: "medium", question: "Which chat channel do you want, and who will reply to customers?" },
  { re: /\b(?:cart|checkout|e-?commerce|online\s+shop)\b/i, label: "Shopping cart / e-commerce", status: "unclear", priority: "high", question: "How many products will be listed, and do you need inventory, coupons or shipping rules?" },
  { re: /\b(?:search|notifications?|newsletter|analytics|seo|multi-?language|multilingual)\b/i, label: "Additional feature", status: "unclear", priority: "low", question: "How important is this extra feature for the first version?" },
];

const TECH_RE = /\b(android|ios|iphone|wordpress|shopify|wix|flutter|react(?:\s+native)?|next\.?js|python|node(?:\.?js)?|firebase|php|laravel|django|figma|webflow)\b/i;
const LANG_RE = /\b(hindi|english|bilingual|marathi|tamil|bengali|gujarati)\b/i;

function firstMatch(
  text: string,
  res: RegExp[],
  exclude?: { start: number; end: number } | null,
): { start: number; end: number; text: string } | null {
  let best: { start: number; end: number; text: string } | null = null;
  for (const re0 of res) {
    const re = new RegExp(re0.source, re0.flags.includes("g") ? re0.flags : re0.flags + "g");
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const span = { start: m.index, end: m.index + m[0].length };
      if (exclude && overlaps(span, exclude)) { if (m[0].length === 0) re.lastIndex++; continue; }
      if (best === null || span.start < best.start) best = { ...span, text: m[0] };
      break;
    }
  }
  return best;
}

function isVagueWord(word: string, vague: VagueFlag[], text: string, at: number): boolean {
  return vague.some((v) => v.start <= at && v.end > at) || STOP.has(word.toLowerCase());
}

/** Extend "website" to "website for my bakery" using up to two plain words. */
function extendProject(text: string, start: number, end: number, vague: VagueFlag[]): { end: number; business: string | null } {
  const tail = text.slice(end);
  const m = /^\s+(?:for|of)\s+(?:(?:my|our|his|her|their|the|a|an)\s+)?/i.exec(tail);
  if (!m) return { end, business: null };
  let pos = end + m[0].length;
  const words: string[] = [];
  let lastEnd = end + m[0].length;
  for (let i = 0; i < 2; i++) {
    const w = /^([A-Za-z][A-Za-z'-]*)/.exec(text.slice(pos));
    if (!w) break;
    if (isVagueWord(w[1], vague, text, pos)) break;
    words.push(w[1]);
    lastEnd = pos + w[1].length;
    pos = lastEnd;
    const sp = /^[ \t]+/.exec(text.slice(pos));
    if (!sp) break;
    pos += sp[0].length;
  }
  if (words.length === 0) return { end, business: null };
  return { end: lastEnd, business: words.join(" ") };
}

const NUMS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };

export interface RulesResult { items: RawItem[]; projectType: string | null }

/** Deterministic extractor. Used as the baseline AND as the offline fallback. */
export function extractWithRules(text: string, vague: VagueFlag[]): RulesResult {
  const items: RawItem[] = [];
  const claim = (a: { start: number; end: number }) => items.some((i) => i.start !== undefined && i.end !== undefined && overlaps({ start: i.start, end: i.end }, a));

  // ---- project type
  let projectType: string | null = null;
  let best: { start: number; end: number; nice: string; type: string } | null = null;
  for (const p of PROJECT_TYPES) {
    const m = p.re.exec(text);
    if (m && (best === null || m.index < best.start)) best = { start: m.index, end: m.index + m[0].length, nice: p.nice, type: p.type };
  }
  if (best) {
    projectType = best.type;
    const ext = extendProject(text, best.start, best.end, vague);
    items.push({
      field: "scope", label: ext.business ? `${best.nice} for ${ext.business}` : `${best.nice} request`,
      quote: text.slice(best.start, ext.end), status: "confirmed", start: best.start, end: ext.end,
    });
    for (const p of PROJECT_TYPES) {
      if (p.type === best.type) continue;
      const m = p.re.exec(text);
      if (!m) continue;
      const span = { start: m.index, end: m.index + m[0].length };
      if (claim(span)) continue;
      items.push({ field: "scope", label: `${p.nice}`, quote: m[0], status: "confirmed", ...span });
    }
  } else {
    items.push({ field: "scope", label: "What exactly should be built?", quote: null, status: "missing", priority: "high",
      question: "What exactly should we build (website, app, logo, social media posts, something else)?" });
  }

  // ---- number of pages
  const pagesM = new RegExp(`\\b(${NUM_WORD})\\s+(?:web\\s?)?pages?\\b`, "i").exec(text);
  if (pagesM) {
    const n = NUMS[pagesM[1].toLowerCase()] ?? pagesM[1];
    items.push({ field: "scope", label: `${n} pages`, quote: pagesM[0], status: "confirmed", start: pagesM.index, end: pagesM.index + pagesM[0].length });
  }

  // ---- named pages / sections
  const seenPages = new Set<string>();
  PAGE_RE.lastIndex = 0;
  let pm: RegExpExecArray | null;
  while ((pm = PAGE_RE.exec(text)) !== null) {
    const key = pm[1].toLowerCase().replace(/\s?page$/, "");
    if (seenPages.has(key)) continue;
    seenPages.add(key);
    const span = { start: pm.index, end: pm.index + pm[0].length };
    if (claim(span)) continue;
    const name = pm[1].replace(/\s+/g, " ");
    items.push({ field: "scope", label: `${name[0].toUpperCase()}${name.slice(1)} page/section`, quote: pm[0], status: "confirmed", ...span });
  }

  // ---- features (usually need detail)
  for (const f of FEATURES) {
    const m = f.re.exec(text);
    if (!m) continue;
    const span = { start: m.index, end: m.index + m[0].length };
    if (items.some((i) => i.label === f.label)) continue;
    if (f.label === "Online payments" && items.some((i) => i.label === "Online ordering")) continue; // covered by one question
    if (f.label === "Shopping cart / e-commerce" && items.some((i) => i.label === "Online ordering")) continue;
    if (f.label === "Chat / WhatsApp integration" && !/\bwhatsapp\b/i.test(m[0]) && !/chat/i.test(m[0])) continue;
    items.push({ field: "scope", label: f.label, quote: m[0], status: f.status, priority: f.priority, question: f.question, ...span });
  }

  // ---- deadline
  const provideSpan = (() => {
    const m = /\b(?:i|we|client)\s*(?:will|can|shall|'ll)\s+(?:provide|send|share|give|supply)\b[^.!?\n]{0,40}/i.exec(text);
    return m ? { start: m.index, end: m.index + m[0].trim().length } : null;
  })();
  const date = firstMatch(text, DATE_RES, provideSpan);
  const deadlineVague = vague.find((v) => v.field === "deadline");
  if (date) {
    items.push({ field: "deadline", label: `Deadline: ${date.text}`, quote: date.text, status: "confirmed", start: date.start, end: date.end });
  } else if (deadlineVague) {
    items.push({ field: "deadline", label: "Deadline (not a real date)", quote: deadlineVague.phrase, status: "unclear", priority: "high",
      question: deadlineVague.question, start: deadlineVague.start, end: deadlineVague.end });
  } else {
    items.push({ field: "deadline", label: "Deadline", quote: null, status: "missing", priority: "high",
      question: "What date should the project be live or delivered? Is a first draft needed earlier?" });
  }

  // ---- budget
  const budget = firstMatch(text, BUDGET_RES);
  const budgetVague = vague.find((v) => v.field === "budget");
  const budgetWord = /\b(?:budget|pricing)\b/i.exec(text);
  if (budget) {
    items.push({ field: "budget", label: `Budget: ${budget.text.trim()}`, quote: budget.text, status: "confirmed", start: budget.start, end: budget.end });
  } else if (budgetVague) {
    items.push({ field: "budget", label: "Budget (no amount given)", quote: budgetVague.phrase, status: "unclear", priority: "high",
      question: budgetVague.question, start: budgetVague.start, end: budgetVague.end });
  } else if (budgetWord) {
    items.push({ field: "budget", label: "Budget (no amount given)", quote: budgetWord[0], status: "unclear", priority: "high",
      question: "What budget range (in INR) should we work within?", start: budgetWord.index, end: budgetWord.index + budgetWord[0].length });
  } else {
    items.push({ field: "budget", label: "Budget", quote: null, status: "missing", priority: "high",
      question: "What budget range (in INR) should we work within?" });
  }

  // ---- style
  const ref =
    /\b(?:similar\s+to|inspired\s+by|like|reference:?)\s+(?:https?:\/\/|www\.)[^\s,;]+/i.exec(text) ??
    /\b(?:brand\s+colou?rs?|colou?r\s+(?:scheme|palette)|style\s+guide)\b[^.!?\n]{0,40}/i.exec(text);
  const styleVague = vague.filter((v) => v.field === "style");
  if (ref) {
    const refText = ref[0].replace(/[.,;:!?)]+$/, "");
    items.push({ field: "style", label: "Style reference given", quote: refText, status: "confirmed", start: ref.index, end: ref.index + refText.length });
  } else if (styleVague.length > 0) {
    items.push({ field: "style", label: `Visual style: ${[...new Set(styleVague.map((v) => v.phrase.toLowerCase()))].join(", ")}`, quote: styleVague[0].phrase, status: "unclear", priority: "medium",
      question: styleVague[0].question, start: styleVague[0].start, end: styleVague[0].end });
  } else {
    items.push({ field: "style", label: "Visual style / branding", quote: null, status: "missing", priority: "medium",
      question: "Do you already have a logo, brand colours, or example designs you like?" });
  }

  // ---- content & assets
  const provide = /\b(?:i|we|client)\s*(?:will|can|shall|'ll)\s+(?:provide|send|share|give|supply)\b[^.!?\n]{0,40}/i.exec(text);
  if (provide) {
    items.push({ field: "content", label: "Client will provide content", quote: provide[0].trim(), status: "confirmed", start: provide.index, end: provide.index + provide[0].trim().length });
  } else {
    items.push({ field: "content", label: "Who provides text, photos and logo?", quote: null, status: "missing", priority: "medium",
      question: "Who will write the text and provide photos, logo and other files - you, or us?" });
  }

  // ---- technical / hosting
  const tech = TECH_RE.exec(text);
  const lang = LANG_RE.exec(text);
  const host = /\b(?:domain|hosting|host|godaddy|namecheap|vercel|cpanel)\b/i.exec(text);
  const techBits: { m: RegExpExecArray; label: string }[] = [];
  if (tech) techBits.push({ m: tech, label: `Platform / tech: ${tech[0]}` });
  if (lang) techBits.push({ m: lang, label: `Language: ${lang[0]}` });
  if (host) techBits.push({ m: host, label: `Domain / hosting mentioned: ${host[0]}` });
  for (const b of techBits) {
    items.push({ field: "technical", label: b.label, quote: b.m[0], status: "confirmed", start: b.m.index, end: b.m.index + b.m[0].length });
  }
  if (techBits.length === 0) {
    const q = projectType === "website"
      ? "Do you already have a domain name and hosting? Which devices matter most (mobile, desktop)?"
      : projectType === "app"
        ? "Which platforms should it run on (Android, iOS, web) and is there an existing system to connect to?"
        : "Are there any technical constraints (file formats, platforms, tools) we should know about?";
    items.push({ field: "technical", label: "Technical details", quote: null, status: "missing", priority: "low", question: q });
  }

  // ---- revisions
  const rev = new RegExp(`\\b(?:${NUM_WORD}|unlimited)\\s+(?:rounds?\\s+of\\s+)?revisions?(?:\\s+rounds?)?\\b|\\brevision\\s+rounds?\\b`, "i").exec(text);
  if (rev) {
    items.push({ field: "revisions", label: `Revisions: ${rev[0]}`, quote: rev[0], status: "confirmed", start: rev.index, end: rev.index + rev[0].length });
  } else {
    items.push({ field: "revisions", label: "Revision rounds & definition of done", quote: null, status: "missing", priority: "low",
      question: "How many revision rounds are included, and who signs off that the work is finished?" });
  }

  return { items, projectType };
}

/** Make sure every core field has at least one item, borrowing from the rules baseline. */
export function ensureCoverage(items: Item[], baseline: Item[]): Item[] {
  const out = [...items];
  for (const f of CORE_FIELDS as Field[]) {
    if (!out.some((i) => i.field === f)) out.push(...baseline.filter((b) => b.field === f));
  }
  return out;
}
