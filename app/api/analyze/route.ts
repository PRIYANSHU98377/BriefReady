import { NextResponse } from "next/server";
import { analyze } from "@/lib/analyze";
import { callGemini } from "@/lib/gemini";

export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_CHARS = 5000;
const MIN_WORDS = 6;

// Tiny in-memory rate limiter (per server instance). Enough to stop accidental abuse during the hackathon.
const hits = new Map<string, { n: number; reset: number }>();
function limited(ip: string): boolean {
  const now = Date.now();
  const h = hits.get(ip);
  if (!h || h.reset < now) {
    hits.set(ip, { n: 1, reset: now + 60_000 });
    return false;
  }
  h.n++;
  return h.n > 15;
}

export async function POST(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  if (limited(ip)) {
    return NextResponse.json({ error: "Too many requests. Please wait a minute and try again." }, { status: 429 });
  }

  let text = "";
  try {
    const body = (await req.json()) as { text?: unknown };
    text = typeof body.text === "string" ? body.text.trim() : "";
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  if (text.split(/\s+/).filter(Boolean).length < MIN_WORDS) {
    return NextResponse.json({ error: "Please paste a bit more detail (at least a full sentence or two)." }, { status: 400 });
  }
  if (text.length > MAX_CHARS) {
    return NextResponse.json({ error: `Message is too long. Please keep it under ${MAX_CHARS} characters.` }, { status: 400 });
  }

  // Privacy: the message is processed in memory only. It is never logged or stored.
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const llm = apiKey ? (t: string) => callGemini(t, apiKey, model) : null;

  const result = await analyze(text, { llm });
  return NextResponse.json(result);
}
