import type { Analysis, Field, Item, Priority, Status, VagueFlag } from "./types";
import { CORE_FIELDS } from "./types";
import { detectVague } from "./vagueTerms";
import { ensureCoverage, extractWithRules } from "./rules";
import { locateQuote, overlaps } from "./verify";
import { buildQuestions, computeScore } from "./brief";
import type { GemOutput } from "./gemini";

export type LlmFn = (text: string) => Promise<GemOutput>;

const FIELDS = new Set<string>(["scope", "deadline", "budget", "style", "content", "technical", "revisions", "other"]);
const STATUSES = new Set<string>(["confirmed", "unclear", "missing"]);
const PRIOS = new Set<string>(["high", "medium", "low"]);

const FALLBACK_Q: Record<Field, string> = {
  scope: "Can you describe exactly what you need built, and which features are essential?",
  deadline: "What exact date should the first draft and the final version be ready?",
  budget: "What budget range (in INR) should we work within?",
  style: "Can you share 2-3 examples of designs you like?",
  content: "Who will provide the text, photos and logo?",
  technical: "Are there any technical constraints (platform, hosting, tools)?",
  revisions: "How many revision rounds are included, and who signs off?",
  other: "Can you clarify this point?",
};

function clip(s: unknown, n: number): string {
  return String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
}

export interface AnalyzeOptions {
  llm?: LlmFn | null;
  now?: () => Date;
}

export async function analyze(rawText: string, opts: AnalyzeOptions = {}): Promise<Analysis> {
  const text = rawText.trim();
  const vague = detectVague(text);
  const baseline: Item[] = extractWithRules(text, vague).items.map((it, i) => ({ ...it, id: `r-${i + 1}`, source: "rules" as const }));

  let engine: Analysis["engine"] = "offline";
  let notice: string | undefined;
  let rejected = 0;
  let items: Item[] = baseline;
  let vagueFlags: VagueFlag[] = vague;

  if (opts.llm) {
    try {
      const out = await opts.llm(text);
      const accepted: Item[] = [];
      for (const g of out.items) {
        const status = STATUSES.has(String(g.status)) ? (g.status as Status) : "unclear";
        const field = (FIELDS.has(String(g.field)) ? g.field : "other") as Field;
        const label = clip(g.label, 90);
        if (!label) continue;
        const priority = (PRIOS.has(String(g.priority)) ? g.priority : undefined) as Priority | undefined;
        if (status === "missing") {
          accepted.push({ id: "", field, label, quote: null, status, priority, question: clip(g.question, 240) || FALLBACK_Q[field], source: "gemini" });
          continue;
        }
        // Verification gate: the quote must exist in the client's message.
        const loc = g.quote ? locateQuote(text, String(g.quote)) : null;
        if (!loc) { rejected++; continue; }
        accepted.push({
          id: "", field, label, status, priority, source: "gemini",
          quote: text.slice(loc.start, loc.end), start: loc.start, end: loc.end,
          question: status === "confirmed" ? undefined : clip(g.question, 240) || FALLBACK_Q[field],
        });
      }
      if (accepted.length === 0) throw new Error("No verifiable items in the AI response");
      // AI-found vague phrases are only kept if they really occur in the text.
      for (const gv of out.vague_phrases) {
        const loc = gv.phrase ? locateQuote(text, String(gv.phrase)) : null;
        if (!loc) continue;
        const span = { start: loc.start, end: loc.end };
        if (vagueFlags.some((v) => overlaps(v, span))) continue;
        vagueFlags = [...vagueFlags, {
          id: "", phrase: text.slice(loc.start, loc.end), ...span, field: "other",
          decision: clip(gv.decision, 160) || "Decide what this means.", question: clip(gv.question, 240) || "Can you clarify what you mean here?",
        }];
      }
      items = ensureCoverage(accepted, baseline);
      engine = "gemini";
    } catch (e) {
      notice = `AI step unavailable (${e instanceof Error ? e.message : "error"}). Showing results from the offline rules engine.`;
      items = baseline;
      vagueFlags = vague;
    }
  } else {
    notice = "Offline rules mode: no GEMINI_API_KEY is set, so results come from the built-in rules engine.";
  }

  // Rules layer can only make an item MORE cautious: a "confirmed" item that contains a vague word becomes "unclear".
  vagueFlags = vagueFlags.sort((a, b) => a.start - b.start).map((v, i) => ({ ...v, id: `vg-${i + 1}` }));
  items = items.map((it) => {
    if (it.status !== "confirmed" || it.start === undefined || it.end === undefined) return it;
    const hit = vagueFlags.find((v) => overlaps(v, { start: it.start!, end: it.end! }));
    if (!hit) return it;
    // A concrete number ("around 20000") keeps its status; approximators alone do not make it unclear.
    if (/\d/.test(it.quote ?? "") && hit.decision.startsWith("Replace the approximate")) return it;
    return { ...it, status: "unclear" as const, question: hit.question, priority: it.priority ?? "medium" };
  });

  const order = CORE_FIELDS as Field[];
  items = items
    .sort((a, b) => order.indexOf(a.field) - order.indexOf(b.field) || (a.start ?? 1e9) - (b.start ?? 1e9))
    .map((it, i) => ({ ...it, id: `it-${i + 1}` }));

  const questions = buildQuestions(items, vagueFlags);
  const { score, rows } = computeScore(items);
  return {
    engine, notice, text, items, vague: vagueFlags, questions, score, scoreRows: rows, rejected,
    generatedAt: (opts.now ? opts.now() : new Date()).toISOString(),
  };
}
