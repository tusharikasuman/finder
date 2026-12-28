"use client";
import { useRouter } from "next/navigation";
import { useState, type ChangeEvent } from "react";

export default function Uploader({ listing, room }: { listing: string; room: number }) {
  const router = useRouter();
  const [status, setStatus] = useState("");
  const [errors, setErrors] = useState<string[]>([]);

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const all = [...(input.files ?? [])];
    const files = all.slice(0, room);
    const failed = all.length > room ? [`Only the first ${room} could be added.`] : [];
    setErrors([]);
    for (const [i, file] of files.entries()) {
      setStatus(`Adding photo ${i + 1} of ${files.length}…`);
      const body = new FormData();
      body.set("listing", listing);
      body.set("file", file);
      try {
        const res = await fetch("/api/photos", { method: "POST", body });
        if (!res.ok) failed.push(`${file.name}: ${(await res.json()).error}`);
      } catch {
        failed.push(`${file.name}: the upload didn't go through. Try again.`);
      }
    }
    input.value = "";
    setStatus("");
    setErrors(failed);
    router.refresh();
  }

  return (
    <div className="quiz">
      <label className="wide">Add photos (JPG, PNG or WebP, up to 15 MB each)
        <input type="file" multiple accept="image/jpeg,image/png,image/webp" onChange={pick} disabled={!!status || room < 1} /></label>
      <div aria-live="polite" className="wide">{status && <p>{status}</p>}{errors.map((e, i) => <p key={i} className="alert">{e}</p>)}</div>
    </div>
  );
}
