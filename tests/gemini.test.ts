import { test } from "node:test";
import assert from "node:assert/strict";
import { callGemini } from "../lib/gemini";
import { analyze } from "../lib/analyze";

function okResponse(obj: unknown, fenced = false) {
  const text = fenced ? "```json\n" + JSON.stringify(obj) + "\n```" : JSON.stringify(obj);
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { status: 200 });
}

test("callGemini sends key in header, JSON schema, and parses fenced JSON", async () => {
  let seen: { url: string; init: RequestInit } | null = null;
  const fakeFetch = (async (url: string, init: RequestInit) => {
    seen = { url, init };
    return okResponse({ items: [{ field: "scope", label: "x", quote: "website", status: "unclear", question: "q", priority: "high" }], vague_phrases: [] }, true);
  }) as unknown as typeof fetch;
  const out = await callGemini("I need a website", "KEY123", "gemini-test", fakeFetch);
  assert.equal(out.items.length, 1);
  assert.match(seen!.url, /models\/gemini-test:generateContent$/);
  assert.equal((seen!.init.headers as Record<string, string>)["x-goog-api-key"], "KEY123");
  const body = JSON.parse(String(seen!.init.body));
  assert.equal(body.generationConfig.responseMimeType, "application/json");
  assert.ok(body.generationConfig.responseSchema.properties.items);
  assert.match(body.contents[0].parts[0].text, /<client_message>/);
});

test("callGemini retries once on 503 then succeeds", async () => {
  let calls = 0;
  const fakeFetch = (async () => {
    calls++;
    return calls === 1 ? new Response("busy", { status: 503 }) : okResponse({ items: [], vague_phrases: [] });
  }) as unknown as typeof fetch;
  const out = await callGemini("hello there friend", "K", "m", fakeFetch);
  assert.equal(calls, 2);
  assert.deepEqual(out.items, []);
});

test("full pipeline with a mocked Gemini: verified items kept, fabricated ones rejected", async () => {
  const fakeFetch = (async () =>
    okResponse({
      items: [
        { field: "scope", label: "Website for bakery", quote: "website for my bakery", status: "confirmed", question: "", priority: "high" },
        { field: "scope", label: "Mobile app", quote: "iOS and Android app", status: "confirmed", question: "", priority: "high" },
      ],
      vague_phrases: [{ phrase: "modern", decision: "Pick a style", question: "Examples?" }],
    })) as unknown as typeof fetch;
  const a = await analyze("Hi, I need a modern website for my bakery quickly.", {
    llm: (t) => callGemini(t, "K", "m", fakeFetch),
  });
  assert.equal(a.engine, "gemini");
  assert.equal(a.rejected, 1);
  assert.ok(a.items.some((i) => i.label === "Website for bakery" && i.source === "gemini"));
  assert.ok(!a.items.some((i) => i.label === "Mobile app"));
});
