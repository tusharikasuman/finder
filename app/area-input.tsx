"use client";
import { useEffect, useId, useRef, useState, type InputHTMLAttributes } from "react";

/** A text box that suggests areas in the city chosen in the same form. Any text is still allowed. */
export default function AreaInput(props: InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  const [names, setNames] = useState<string[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined), latest = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);

  function suggest(input: HTMLInputElement) {
    const n = ++latest.current;
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const city = input.form ? String(new FormData(input.form).get("city") ?? "") : "";
      try {
        const res = await fetch(`/api/areas?${new URLSearchParams({ city, q: input.value })}`);
        const found = res.ok ? await res.json() : [];
        if (n === latest.current) setNames(found);
      } catch { /* suggestions are optional */ }
    }, 150);
  }
  return <><input {...props} list={id} autoComplete="off" onChange={(e) => suggest(e.currentTarget)} /><datalist id={id}>{names.map((a) => <option key={a} value={a} />)}</datalist></>;
}
