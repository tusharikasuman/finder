"use client";
import { useState, type FormEvent } from "react";
import { CITIES, type City } from "@/lib/types";
import type { Review } from "@/lib/review";

type Result = Omit<Review, "flags"> & { flags: (Review["flags"][number] & { quoteChecked: boolean | null })[] };
const LEVEL = { high: "Push back", medium: "Ask to change", low: "Worth knowing" } as const;

export default function Checker({ city }: { city?: City }) {
  const [mode, setMode] = useState<"file" | "text">("file");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [r, setR] = useState<Result | null>(null);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = new FormData(e.currentTarget);
    setBusy(true); setError(""); setR(null);
    try {
      const res = await fetch("/api/agreement", { method: "POST", body });
      const data = await res.json();
      if (res.ok) setR(data); else setError(data.error);
    } catch {
      setError("The check didn't go through. Check your connection and try again.");
    } finally { setBusy(false); }
  }

  return (
    <section className="band">
      <form onSubmit={submit} className="quiz">
        <label>City<select name="city" defaultValue={city}>{CITIES.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label>How to add it<select value={mode} onChange={(e) => setMode(e.target.value as "file" | "text")}><option value="file">Upload a file</option><option value="text">Paste the text</option></select></label>
        {mode === "file"
          ? <label className="wide">Agreement (PDF, JPG or PNG, up to 10 MB)<input key="f" type="file" name="file" required accept=".pdf,.jpg,.jpeg,.png" /></label>
          : <label className="wide">Agreement text<textarea key="t" name="text" required rows={10} /></label>}
        <p className="wide">Hide Aadhaar, PAN and bank numbers first. Your agreement is sent to Anthropic&rsquo;s Claude to be read, and Anthropic may keep it for up to 30 days. Basera doesn&rsquo;t save it.</p>
        <button disabled={busy}>{busy ? "Reading your agreement…" : "Check agreement"}</button>
      </form>
      <div aria-live="polite">
        {busy && <p>This can take a minute or two.</p>}
        {error && <p className="alert">{error}</p>}
        {r && !r.isRentalAgreement && <p className="alert">This doesn&rsquo;t look like a rent agreement. {r.summary}</p>}
        {r?.isRentalAgreement && (
          <article className="review">
            <h2>What you&rsquo;d be agreeing to</h2>
            <p className="lead">{r.summary}</p>
            <table><tbody>{r.terms.map((t, i) => <tr key={i}><td>{t.label}</td><td>{t.value}</td></tr>)}</tbody></table>
            <h2>{r.flags.length ? "Clauses to look at" : "No worrying clauses found"}</h2>
            {r.flags.map((f, i) => (
              <section key={i} className={`flag ${f.severity}`}>
                <b className="level">{LEVEL[f.severity]}</b>
                <h3>{f.title}</h3>
                <blockquote>{f.quote}</blockquote>
                {f.quoteChecked === false && <p><b>We couldn&rsquo;t find this exact wording in your text.</b> Check the clause yourself.</p>}
                <p>{f.why}</p>
                <p><b>Ask for:</b> {f.ask}</p>
              </section>
            ))}
            {r.missing.length > 0 && <><h2>Missing from the agreement</h2><ul>{r.missing.map((m, i) => <li key={i}><b>{m.clause}.</b> {m.why}</li>)}</ul></>}
            {r.beforeSigning.length > 0 && <><h2>Before you sign</h2><ul>{r.beforeSigning.map((b, i) => <li key={i}>{b}</li>)}</ul></>}
            <p>This is an AI reading, not legal advice. It can miss things, so ask a lawyer about anything with real money at stake.</p>
          </article>
        )}
      </div>
    </section>
  );
}
