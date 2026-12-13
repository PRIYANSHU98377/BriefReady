import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    ok: true,
    app: "BriefReady",
    engine: process.env.GEMINI_API_KEY ? "gemini+verifier" : "offline-rules",
    model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
  });
}
