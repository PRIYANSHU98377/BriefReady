// Quote verification: the heart of BriefReady's "never invent requirements" promise.
// An AI-proposed item is only kept if its quote really appears in the client's message.

function mapChar(ch: string): string {
  if (ch === "\u2018" || ch === "\u2019") return "'";
  if (ch === "\u201C" || ch === "\u201D") return '"';
  if (ch === "\u2013" || ch === "\u2014") return "-";
  if (ch === "\u00A0") return " ";
  return ch;
}

export function normalizeWithMap(s: string): { norm: string; map: number[] } {
  const out: string[] = [];
  const map: number[] = [];
  for (let i = 0; i < s.length; i++) {
    const ch = mapChar(s[i]);
    if (/\s/.test(ch)) {
      if (out.length > 0 && out[out.length - 1] !== " ") {
        out.push(" ");
        map.push(i);
      }
      continue;
    }
    const lower = ch.toLowerCase();
    for (const c of lower) {
      out.push(c);
      map.push(i);
    }
  }
  return { norm: out.join(""), map };
}

const EDGE = /^[\s"'.,;:!?()\[\]-]+|[\s"'.,;:!?()\[\]-]+$/g;

/** Returns the [start, end) span of `quote` inside `original`, or null if it is not there. */
export function locateQuote(original: string, quote: string): { start: number; end: number } | null {
  if (!quote) return null;
  const { norm, map } = normalizeWithMap(original);
  const q = normalizeWithMap(quote).norm.replace(EDGE, "");
  if (q.length < 2) return null;
  const idx = norm.indexOf(q);
  if (idx === -1) return null;
  const start = map[idx];
  const end = map[idx + q.length - 1] + 1;
  return { start, end };
}

export function overlaps(a: { start: number; end: number }, b: { start: number; end: number }): boolean {
  return a.start < b.end && b.start < a.end;
}
