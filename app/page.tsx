"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Analysis, Item, Status } from "@/lib/types";
import { FIELD_LABEL } from "@/lib/types";
import { SAMPLES } from "@/lib/samples";
import { buildBriefMarkdown, buildClientMessage, scoreLabel, type Tone } from "@/lib/brief";

type Filter = "all" | Status;
type SpanKind = "confirmed" | "unclear" | "vague";
interface Span { start: number; end: number; kind: SpanKind; id: string }

const KIND_RANK: Record<SpanKind, number> = { vague: 3, unclear: 2, confirmed: 1 };

function buildSegments(text: string, spans: Span[]) {
  const cuts = new Set<number>([0, text.length]);
  spans.forEach((s) => { cuts.add(Math.max(0, s.start)); cuts.add(Math.min(text.length, s.end)); });
  const pts = [...cuts].sort((a, b) => a - b);
  const segs: { text: string; kind?: SpanKind; ids: string[] }[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    if (a === b) continue;
    const cover = spans.filter((s) => s.start <= a && s.end >= b);
    const kind = cover.length ? cover.reduce((m, s) => (KIND_RANK[s.kind] > KIND_RANK[m] ? s.kind : m), cover[0].kind) : undefined;
    segs.push({ text: text.slice(a, b), kind, ids: cover.map((c) => c.id) });
  }
  return segs;
}

function Ring({ score }: { score: number }) {
  const r = 46, c = 2 * Math.PI * r;
  const tone = scoreLabel(score).tone;
  const color = tone === "good" ? "#14804a" : tone === "mid" ? "#e39b14" : "#c23030";
  return (
    <div className="ring" role="img" aria-label={`Readiness score ${score} out of 100`}>
      <svg width="112" height="112" viewBox="0 0 112 112">
        <circle cx="56" cy="56" r={r} fill="none" stroke="#e9edf5" strokeWidth="10" />
        <circle cx="56" cy="56" r={r} fill="none" stroke={color} strokeWidth="10" strokeLinecap="round"
          strokeDasharray={`${(score / 100) * c} ${c}`} style={{ transition: "stroke-dasharray .6s ease" }} />
      </svg>
      <div className="num"><div>{score}<small>of 100</small></div></div>
    </div>
  );
}

const STATUS_TEXT: Record<Status, string> = { confirmed: "CONFIRMED", unclear: "UNCLEAR", missing: "MISSING" };

export default function Home() {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [a, setA] = useState<Analysis | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [tone, setTone] = useState<Tone>("friendly");
  const [clientName, setClientName] = useState("");
  const [dark, setDark] = useState(false);
  const [msg, setMsg] = useState("");
  const [brief, setBrief] = useState("");
  const [toast, setToast] = useState("");
  const resultsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = typeof window !== "undefined" ? localStorage.getItem("briefready-theme") : null;
    if (saved === "dark") {
      setDark(true);
      document.documentElement.setAttribute("data-theme", "dark");
    }
  }, []);

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    if (next) {
      document.documentElement.setAttribute("data-theme", "dark");
      localStorage.setItem("briefready-theme", "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
      localStorage.setItem("briefready-theme", "light");
    }
  }

  async function run(input = text) {
    setError(""); setLoading(true);
    try {
      const res = await fetch("/api/analyze", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: input }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong.");
      const out = data as Analysis;
      setA(out); setActive(null); setFilter("all");
      setPicked(new Set(out.questions.map((q) => q.id)));
      setBrief(buildBriefMarkdown(out));
      setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally { setLoading(false); }
  }

  const chosenQs = useMemo(() => (a ? a.questions.filter((q) => picked.has(q.id)) : []), [a, picked]);
  useEffect(() => { if (a) setMsg(buildClientMessage(chosenQs, tone, clientName)); }, [a, chosenQs, tone, clientName]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(""), 1800); return () => clearTimeout(t); }, [toast]);

  async function copy(value: string, what: string) {
    try { await navigator.clipboard.writeText(value); }
    catch {
      const ta = document.createElement("textarea");
      ta.value = value; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); document.body.removeChild(ta);
    }
    setToast(`${what} copied`);
  }

  function download() {
    const blob = new Blob([brief], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url; link.download = "project-brief.md"; link.click();
    URL.revokeObjectURL(url);
    setToast("Brief downloaded");
  }

  const spans: Span[] = useMemo(() => {
    if (!a) return [];
    const s: Span[] = [];
    a.items.forEach((i) => { if (i.start !== undefined && i.end !== undefined && i.quote) s.push({ start: i.start, end: i.end, kind: i.status === "confirmed" ? "confirmed" : "unclear", id: i.id }); });
    a.vague.forEach((v) => s.push({ start: v.start, end: v.end, kind: "vague", id: v.id }));
    return s;
  }, [a]);
  const segments = useMemo(() => (a ? buildSegments(a.text, spans) : []), [a, spans]);

  const shown: Item[] = a ? a.items.filter((i) => filter === "all" || i.status === filter) : [];
  const counts = a ? { confirmed: a.items.filter((i) => i.status === "confirmed").length, unclear: a.items.filter((i) => i.status === "unclear").length, missing: a.items.filter((i) => i.status === "missing").length } : null;
  const verdict = a ? scoreLabel(a.score) : null;

  return (
    <>
      <header className="top">
        <div className="top-in">
          <div className="brand">Brief<span>Ready</span></div>
          <div className="top-right">
            <div className="tag">Turn vague requests into clear, verified briefs</div>
            <button type="button" className="theme-btn" onClick={toggleTheme} aria-pressed={dark} aria-label="Toggle dark mode">
              {dark ? "Light mode" : "Dark mode"}
            </button>
          </div>
        </div>
      </header>

      <main className="wrap">
        <section className="hero">
          <h1>Paste a vague client message. Get a clear brief, with proof.</h1>
          <p>BriefReady separates what the client confirmed from what is unclear or missing, shows their exact words next to every item, flags vague terms, and writes the questions to send back. Nothing is invented.</p>
        </section>

        <section className="card" aria-labelledby="in-h">
          <h2 id="in-h">1. Paste the client&apos;s message</h2>
          <div className="row" style={{ marginBottom: 10 }}>
            <span style={{ fontSize: 13, color: "#6b7280" }}>Try a sample:</span>
            {SAMPLES.map((s) => (
              <button key={s.id} className="chip" onClick={() => { setText(s.text); setError(""); }}>{s.title}</button>
            ))}
          </div>
          <label className="sr" htmlFor="msg">Client message</label>
          <textarea id="msg" className="msg" value={text} onChange={(e) => setText(e.target.value)} maxLength={5000}
            onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !loading && text.trim().length > 0) { e.preventDefault(); run(); } }}
            placeholder={"Paste the client's chat or email here, e.g.\n\"Hi, I need a modern website for my bakery quickly...\""} />
          <div className="row" style={{ marginTop: 10 }}>
            <button className="btn" onClick={() => run()} disabled={loading || text.trim().length === 0}>
              {loading ? (<><span className="spin" />Analysing...</>) : "Analyse request"}
            </button>
            <button className="btn ghost" onClick={() => { setText(""); setA(null); setError(""); }}>Clear</button>
            <span className="meta">{text.length} / 5000</span>
          </div>
          {error && <div className="err" role="alert">{error}</div>}
          <div className="privacy">AI-assisted draft. Your message is processed in memory only and is never stored. Always review the result before sending anything to a client.</div>
        </section>

        {!a && (
          <section className="empty-grid no-print" aria-label="How BriefReady works">
            <div className="step-card">
              <div className="step-num">1</div>
              <h3>Extract &amp; Prove</h3>
              <p>Separates Confirmed, Unclear, and Missing requirements — every item is backed by an exact quote from the client&apos;s message.</p>
            </div>
            <div className="step-card">
              <div className="step-num">2</div>
              <h3>Flag Vague Words</h3>
              <p>Catches ~70 English and Hinglish phrases like <em>modern</em>, <em>ASAP</em>, <em>flexible</em>, and <em>jaldi</em> before you quote.</p>
            </div>
            <div className="step-card">
              <div className="step-num">3</div>
              <h3>Ask &amp; Export</h3>
              <p>Generates prioritised questions, a ready-to-send reply in 3 tones, and an editable brief you can copy, download, or print.</p>
            </div>
          </section>
        )}

        {a && verdict && counts && (
          <div ref={resultsRef} style={{ scrollMarginTop: 12 }}>
            <div className="grid">
              {/* LEFT COLUMN */}
              <div className="stack">
                <section className="card">
                  <h2>
                    2. Brief readiness
                    <span className={`engine ${a.engine === "gemini" ? "ai" : "off"}`}>{a.engine === "gemini" ? "Gemini AI + quote verifier" : "Offline rules mode"}</span>
                  </h2>
                  {a.notice && <div className="notice">{a.notice}</div>}
                  <div className="score">
                    <Ring score={a.score} />
                    <div className="bars">
                      <div className={`verdict ${verdict.tone}`}>{verdict.text}</div>
                      {a.scoreRows.map((r) => {
                        const pct = r.max ? (r.points / r.max) * 100 : 0;
                        const col = pct >= 75 ? "#14804a" : pct >= 35 ? "#e39b14" : "#c23030";
                        return (
                          <div className="bar" key={r.field}>
                            <span>{r.label}</span>
                            <div className="track"><div className="fill" style={{ width: `${pct}%`, background: col }} /></div>
                            <span>{Math.round(r.points)}/{r.max}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  {a.rejected > 0 && (
                    <div className="notice" style={{ marginTop: 12, marginBottom: 0 }}>
                      Verifier at work: {a.rejected} AI-suggested item{a.rejected > 1 ? "s were" : " was"} rejected because the quote was not found in the client&apos;s message.
                    </div>
                  )}
                </section>

                <section className="card">
                  <h2>3. The client&apos;s message, highlighted</h2>
                  <div className="hl" aria-label="Client message with highlights">
                    {segments.map((s, i) =>
                      s.kind ? (
                        <mark key={i} className={`m-${s.kind}${active && s.ids.includes(active) ? " m-active" : ""}`}>{s.text}</mark>
                      ) : (<span key={i}>{s.text}</span>),
                    )}
                  </div>
                  <div className="legend">
                    <span><i style={{ background: "#bfebcf" }} />Confirmed</span>
                    <span><i style={{ background: "#ffd0d0" }} />Unclear</span>
                    <span><i style={{ background: "#ffe08a" }} />Vague word</span>
                    <span>Click any row or vague word to find it in the message.</span>
                  </div>
                </section>

                <section className="card">
                  <h2>4. Requirements found</h2>
                  <div className="row no-print" style={{ marginBottom: 10 }}>
                    {(["all", "confirmed", "unclear", "missing"] as Filter[]).map((f) => (
                      <button key={f} className={`chip${filter === f ? " on" : ""}`} aria-pressed={filter === f} onClick={() => setFilter(f)}>
                        {f === "all" ? `All (${a.items.length})` : `${f[0].toUpperCase()}${f.slice(1)} (${counts[f]})`}
                      </button>
                    ))}
                  </div>
                  <div className="scroll">
                    <table className="tbl">
                      <thead><tr><th>Requirement</th><th>Status</th><th>Client&apos;s words</th></tr></thead>
                      <tbody>
                        {shown.map((it) => (
                          <tr key={it.id} className={`rowbtn${active === it.id ? " active" : ""}`} tabIndex={0} aria-pressed={active === it.id}
                            onClick={() => setActive(active === it.id ? null : it.id)}
                            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setActive(active === it.id ? null : it.id); } }}>
                            <td>{it.label}<span className="fieldtag">{FIELD_LABEL[it.field]}</span></td>
                            <td><span className={`badge b-${it.status}`}>{STATUS_TEXT[it.status]}</span></td>
                            <td>{it.quote ? <span className="q">&ldquo;{it.quote}&rdquo;</span> : <span className="none">(not mentioned)</span>}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                {a.vague.length > 0 && (
                  <section className="card">
                    <h2>5. Vague terms to settle <span className="badge b-vague">{a.vague.length}</span></h2>
                    <div className="vlist">
                      {a.vague.map((v) => (
                        <button key={v.id} className={`vitem${active === v.id ? " active" : ""}`} aria-pressed={active === v.id} onClick={() => setActive(active === v.id ? null : v.id)}>
                          <b>&ldquo;{v.phrase}&rdquo;</b> &rarr; {v.decision}
                        </button>
                      ))}
                    </div>
                  </section>
                )}
              </div>

              {/* RIGHT COLUMN */}
              <div className="stack">
                <section className="card">
                  <h2>
                    6. Questions to send (by priority)
                    {chosenQs.length > 0 && (
                      <button type="button" className="btn small ghost no-print" style={{ marginLeft: "auto" }}
                        onClick={() => copy(chosenQs.map((q, i) => `${i + 1}. ${q.text}`).join("\n"), "Questions")}>
                        Copy questions
                      </button>
                    )}
                  </h2>
                  {a.questions.length === 0 ? <p>All key points are confirmed. Nothing to ask.</p> : (
                    <ul className="qlist">
                      {a.questions.map((q) => (
                        <li className="qitem" key={q.id}>
                          <input type="checkbox" id={q.id} checked={picked.has(q.id)}
                            onChange={(e) => { const n = new Set(picked); if (e.target.checked) n.add(q.id); else n.delete(q.id); setPicked(n); }} />
                          <label htmlFor={q.id}>
                            <span className={`badge b-${q.priority}`} style={{ marginRight: 8 }}>{q.priority.toUpperCase()}</span>
                            {q.text}
                            <div className="why">{q.why}</div>
                          </label>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="card">
                  <h2>7. Ready-to-send message</h2>
                  <div className="row no-print" style={{ marginBottom: 8 }}>
                    <label htmlFor="tone" style={{ fontSize: 13 }}>Tone</label>
                    <select id="tone" value={tone} onChange={(e) => setTone(e.target.value as Tone)}>
                      <option value="friendly">Friendly</option>
                      <option value="formal">Formal</option>
                      <option value="hinglish">Hinglish</option>
                    </select>
                    <label htmlFor="cname" className="sr">Client name (optional)</label>
                    <input id="cname" className="name-in" type="text" value={clientName} onChange={(e) => setClientName(e.target.value)} placeholder="Client name (opt.)" maxLength={40} />
                    <button className="btn small" onClick={() => copy(msg, "Message")}>Copy message</button>
                  </div>
                  <textarea className="edit" rows={9} value={msg} onChange={(e) => setMsg(e.target.value)} aria-label="Message to client" />
                </section>

                <section className="card">
                  <h2>8. Editable project brief</h2>
                  <div className="row no-print" style={{ marginBottom: 8 }}>
                    <button className="btn small" onClick={() => copy(brief, "Brief")}>Copy brief</button>
                    <button className="btn small ghost" onClick={download}>Download .md</button>
                    <button className="btn small ghost" onClick={() => window.print()}>Print / PDF</button>
                    <button className="btn small ghost" onClick={() => setBrief(buildBriefMarkdown(a))}>Reset</button>
                  </div>
                  <textarea className="edit mono" rows={18} value={brief} onChange={(e) => setBrief(e.target.value)} aria-label="Editable project brief" />
                </section>

                <section className="card">
                  <h2>Coming in Round 3</h2>
                  <ul className="road">
                    <li><b>Reply-merge:</b> paste the client&apos;s answers and the brief updates itself.</li>
                    <li><b>Project-type templates:</b> website, logo, app and video question sets.</li>
                    <li><b>Hindi / Hinglish output</b> and a shareable client summary.</li>
                  </ul>
                </section>
              </div>
            </div>
          </div>
        )}

        <p className="foot">BriefReady never stores your messages. AI assistance: Gemini API for extraction, plus a deterministic rules layer and a quote verifier. Built for the TryHackingMe / Google BuildX hackathon.</p>
      </main>
      {toast && <div className="toast" role="status">{toast}</div>}
    </>
  );
}
