import type { Field, VagueFlag } from "./types";
import { overlaps } from "./verify";

interface VagueDef {
  forms: string[];
  field: Field;
  decision: string;
  question: string;
}

const STYLE_Q = "Can you share 2-3 websites or designs whose look you like, plus any brand colours?";
const DEADLINE_Q = "What exact date should the first draft and the final version be ready?";
const BUDGET_Q = "What budget range (in INR) should we work within?";
const QTY_Q = "Roughly how many exactly (pages, items, posts, screens)?";

export const VAGUE_DEFS: VagueDef[] = [
  // ---- style / look
  { forms: ["modern", "modern-looking", "contemporary", "trendy", "stylish", "sleek", "fresh", "elegant", "minimal", "minimalist", "premium", "catchy", "creative", "unique", "eye-catching", "energetic", "attractive", "beautiful", "professional", "clean", "nice", "good looking", "looks good", "look good", "awesome", "best"],
    field: "style", decision: "Pick a visual direction (examples, colours, mood).", question: STYLE_Q },
  { forms: ["badiya", "accha", "achha", "sundar", "mast", "zabardast"],
    field: "style", decision: "Pick a visual direction (examples, colours, mood).", question: STYLE_Q },
  // ---- deadline
  { forms: ["asap", "as soon as possible", "urgent", "urgently", "quickly", "quick", "soon", "immediately", "right away", "before the launch", "before launch", "when ready", "at the earliest", "when possible", "eventually", "later"],
    field: "deadline", decision: "Agree an exact date, and whether a draft or the final version is due.", question: DEADLINE_Q },
  { forms: ["jaldi", "jaldi se", "turant", "abhi"],
    field: "deadline", decision: "Agree an exact date, and whether a draft or the final version is due.", question: DEADLINE_Q },
  // ---- budget
  { forms: ["flexible", "reasonable", "affordable", "cheap", "low budget", "not too expensive", "decent budget", "good budget", "negotiable", "open to suggestions", "budget is open", "open budget", "pricing is open"],
    field: "budget", decision: "Agree a budget range before quoting.", question: BUDGET_Q },
  // ---- scope / quantity
  { forms: ["simple", "basic", "standard", "usual", "easy", "user-friendly", "user friendly", "intuitive", "smooth"],
    field: "scope", decision: "Decide which features are essential for version 1.", question: "Which 3-5 features are essential for the first version? Everything else can come later." },
  { forms: ["some", "few", "several", "many", "a lot of", "lots of", "multiple", "various"],
    field: "scope", decision: "Replace the loose quantity with a number.", question: QTY_Q },
  { forms: ["thoda", "thodi", "kuch", "zyada", "bahut saare"],
    field: "scope", decision: "Replace the loose quantity with a number.", question: QTY_Q },
  { forms: ["etc", "etc.", "and so on", "everything", "all features", "all the features", "advanced", "interactive", "dynamic", "engaging", "something like"],
    field: "scope", decision: "List the exact items instead of an open-ended phrase.", question: "Can you list the exact features or pages included (instead of \"etc.\" / \"everything\")?" },
  { forms: ["around", "approximately", "roughly", "maybe", "probably", "or so"],
    field: "scope", decision: "Replace the approximate figure with an exact one.", question: "You said \"around / maybe\" - what is the exact number or the minimum you need?" },
  { forms: ["better", "improve", "improved", "upgrade", "revamp", "more professional"],
    field: "scope", decision: "Define what \"better\" means (speed, design, conversions, content).", question: "What exactly should be better - design, speed, content, or sales/conversions? What is not working today?" },
  // ---- technical
  { forms: ["secure", "scalable", "robust", "high performance", "fast", "fast loading", "fast-loading"],
    field: "technical", decision: "Define the requirement (login, payments, expected users).", question: "What do \"secure / fast / scalable\" mean here - e.g. login, payments, personal data, page-load time, expected number of users?" },
  // ---- decisions left to the builder
  { forms: ["you decide", "your choice", "up to you", "whatever", "anything is fine", "as you like"],
    field: "other", decision: "Confirm which decisions the client is delegating.", question: "Which decisions are you happy to leave to us, and which ones need your approval?" },
];

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const COMPILED = VAGUE_DEFS.flatMap((def) =>
  def.forms.map((form) => ({
    def,
    form,
    re: new RegExp("(?<![\\p{L}\\p{N}])" + escapeRe(form) + "(?![\\p{L}\\p{N}])", "giu"),
  })),
);

/** Rule-based vague-term scan. Deterministic and explainable: it never depends on the AI. */
export function detectVague(text: string): VagueFlag[] {
  const found: Omit<VagueFlag, "id">[] = [];
  for (const { def, re } of COMPILED) {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      found.push({
        phrase: m[0],
        start: m.index,
        end: m.index + m[0].length,
        field: def.field,
        decision: def.decision,
        question: def.question,
      });
      if (m[0].length === 0) re.lastIndex++;
    }
  }
  // keep the longest match when two overlap (e.g. "as soon as possible" over "soon")
  found.sort((a, b) => b.end - b.start - (a.end - a.start) || a.start - b.start);
  const kept: Omit<VagueFlag, "id">[] = [];
  for (const f of found) if (!kept.some((k) => overlaps(k, f))) kept.push(f);
  kept.sort((a, b) => a.start - b.start);
  return kept.map((f, i) => ({ ...f, id: `vg-${i + 1}` }));
}
