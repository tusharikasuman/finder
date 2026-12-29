"use client";
import { useEffect, useRef } from "react";
import { SHARING, type Room } from "@/lib/types";

/** Rent, deposit and free beds per room type. Once one box in a row is filled, the browser asks for the rest of that row. */
export default function RoomRows({ rooms }: { rooms: Room[] }) {
  const box = useRef<HTMLFieldSetElement>(null);
  function check() {
    const rows = [...box.current!.querySelectorAll("div")].map((d) => [...d.querySelectorAll("input")]);
    for (const row of rows) { const used = row.some((i) => i.value); row.forEach((i) => { i.required = used; }); }
    rows[0][0].setCustomValidity(rows.flat().some((i) => i.value) ? "" : "Fill in at least one room type.");
  }
  useEffect(check, []);
  return (
    <fieldset ref={box} className="wide sharing" onInput={check}>
      <legend>Your rooms. Leave out the types you don&rsquo;t have.</legend>
      {Object.entries(SHARING).map(([beds, name]) => {
        const r = rooms.find((x) => x.beds === Number(beds));
        return <div key={beds} role="group" aria-label={name}><b>{name}</b>
          <label>Rent per bed (₹)<input name={`rent${beds}`} type="number" min={1000} max={10000000} defaultValue={r?.rent} /></label>
          <label>Deposit (₹)<input name={`deposit${beds}`} type="number" min={0} max={10000000} defaultValue={r?.deposit} /></label>
          <label>Free beds<input name={`vacant${beds}`} type="number" min={0} max={999} defaultValue={r?.vacant} /></label></div>;
      })}
    </fieldset>
  );
}
