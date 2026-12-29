import type { City, Kind, Profile } from "@/lib/types";

/** A stable number from an id, so the same home or person is always drawn the same way. */
const hash = (s: string) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };

type Win = { x: number; y: number; w: number; h: number; lit: boolean };
const Windows = ({ list }: { list: Win[] }) => list.map((r, i) =>
  <rect key={i} x={r.x} y={r.y} width={r.w} height={r.h} rx="2" className={r.lit ? "win lit" : "win"} style={{ transitionDelay: `${(i * 37) % 240}ms` }} />);

const grid = (x: number, y: number, cols: number, rows: number, dx: number, dy: number, w: number, h: number): Win[] =>
  Array.from({ length: cols * rows }, (_, i) => ({ x: x + (i % cols) * dx, y: y + Math.floor(i / cols) * dy, w, h, lit: (i * 7 + x) % 5 !== 0 }));

const Finial = ({ x, y }: { x: number; y: number }) => <path className="trim" d={`M${x - 2} ${y}h4v-12h-4z`} />;

function Shape({ city }: { city: City }) {
  switch (city) {
    case "Gurugram": return <>
      <path className="shade" d="M112 78h62v182h-62z" /><path className="wall" d="M26 46 120 12v248H26z" />
      <Windows list={[...grid(38, 62, 4, 9, 20, 21, 13, 13), ...grid(130, 94, 2, 7, 20, 23, 12, 14)]} /></>;
    case "Delhi": return <>
      <Finial x={100} y={42} /><path className="trim" d="M58 98c0-34 20-58 42-58s42 24 42 58z" /><path className="shade" d="M54 96h92v26H54z" />
      <path className="wall" d="M18 120h164v140H18z" /><path className="trim" d="M12 116h176v9H12z" />
      <path className="dark" d="M78 260v-62c0-15 10-26 22-31 12 5 22 16 22 31v62z" />
      <Windows list={[...grid(34, 142, 2, 3, 22, 34, 13, 20), ...grid(132, 142, 2, 3, 22, 34, 13, 20)]} /></>;
    case "Bangalore": return <>
      <path className="shade" d="M50 52h62v40H50z" /><path className="wall" d="M22 80h116v180H22z" /><path className="trim" d="M17 76h126v8H17z" />
      <Windows list={[...grid(60, 58, 2, 1, 26, 0, 15, 12), ...grid(36, 98, 4, 5, 25, 31, 15, 18)]} />
      <path className="trunk" d="M155 260v-70h8v70z" /><g className="bloom"><circle cx="159" cy="172" r="27" /><circle cx="139" cy="190" r="19" /><circle cx="178" cy="192" r="19" /></g></>;
    case "Hyderabad": return <>
      {[16, 160].map((x) => <g key={x}><Finial x={x + 12} y={38} /><path className="trim" d={`M${x} 56c0-12 6-20 12-20s12 8 12 20z`} /><path className="shade" d={`M${x} 56h24v204H${x}z`} /><path className="trim" d={`M${x - 4} 86h32v7h-32zm0 44h32v7h-32z`} /></g>)}
      <path className="wall" d="M40 118h120v142H40z" /><path className="trim" d="M36 112h128v9H36z" />
      <path className="dark" d="M66 260v-46c0-20 16-34 34-42 18 8 34 22 34 42v46z" />
      <Windows list={grid(50, 132, 5, 1, 22, 0, 12, 20)} /></>;
    case "Pune": return <>
      <path className="hill" d="M0 260V130l34-44 36 30 44-54 86 84v114z" /><path className="wall" d="M24 148h152v112H24z" /><path className="tile" d="M8 152 42 106h116l34 46z" />
      <path className="trim" d="M24 200h152v7H24z" /><Windows list={[...grid(38, 164, 5, 1, 27, 0, 15, 24), ...grid(38, 216, 5, 1, 27, 0, 15, 28)]} /></>;
  }
}

/** One of the buildings in the city picker. */
export const CityArt = ({ city }: { city: City }) =>
  <svg className="art" data-city={city} viewBox="0 0 200 260" aria-hidden="true"><Shape city={city} /></svg>;

/** A home's picture until it has photos. The lit windows are what's for rent: one room, one floor, or a PG's free beds (all of it if we don't know how many). */
export function HomeArt({ id, city, kind, vacant }: { id: string; city: City; kind: Kind; vacant?: number | null }) {
  const n = hash(id), floor = n % 3, col = (n >>> 3) % 5;
  const left = (n >>> 5) % 2 === 0;
  const list = Array.from({ length: 15 }, (_, i) => {
    const f = Math.floor(i / 5), c = i % 5;
    return { x: 74 + c * 33, y: 66 + f * 43, w: 20, h: 25, lit: kind === "pg" ? vacant == null || (i * 7 + n) % 15 < vacant : (f === floor && (kind === "flat" || c === col)) };
  });
  return (
    <svg className="art home-art" data-city={city} viewBox="0 0 300 200" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <circle className="orb" cx={left ? 262 : 38} cy="36" r="15" />
      <path className="far" d="M0 200v-70h34v-30h30v100zm236 0V92h28v26h36v82z" />
      {left ? <g className="tank"><path d="M84 28h34v20H84z" /><path d="M89 48h4v6h-4zm20 0h4v6h-4z" /></g>
        : <g><path className="line" d="M176 54V30m50 24V30m-50 3q25 9 50 0" /><path className="tile" d="M184 35h10v13h-10z" /><path className="bloom" d="M198 37h11v11h-11z" /><path className="trim" d="M212 35h8v14h-8z" /></g>}
      <path className="wall" d="M58 54h184v146H58z" /><path className="trim" d="M52 49h196v8H52z" />
      {[0, 1, 2].map((f) => <path key={f} className="shade" d={`M58 ${96 + f * 43}h184v6H58z`} />)}
      <Windows list={list} />
      {kind === "flat" && <path className="line" d={`M66 ${95 + floor * 43}v-11h168v11m-140 0v-11m28 11v-11m28 11v-11m28 11v-11m28 11v-11`} />}
    </svg>
  );
}

const SKIN = ["#8d5a3b", "#a86f4a", "#c48a60", "#6f452d"], TOPS = ["#e8590c", "#0f8b8d", "#d6336c", "#f2b705", "#5a6fd8"];
/** Someone at their window: sun for early risers, moon for night owls, and a plant for the tidy. */
export function PersonArt({ p }: { p: Pick<Profile, "id" | "name" | "city" | "sleep" | "tidy"> }) {
  const n = hash(p.id + p.name), night = p.sleep === "late", hair = (n >>> 4) % 3;
  return (
    <svg className="person" data-city={p.city} viewBox="0 0 120 140" aria-hidden="true">
      <path className="wall" d="M0 0h120v140H0z" /><path className="trim" d="M12 10h96v110H12z" />
      <path fill={night ? "#1c2a63" : "#a9def2"} d="M20 18h80v94H20z" />
      {night ? <path fill="#ffe27a" d="M84 26a11 11 0 1 0 10 16 13 13 0 0 1-10-16z" /> : <circle fill="#ffb52e" cx="84" cy="35" r="9" />}
      {hair === 0 && <path fill="#1d1512" d="M38 62c0-34 44-34 44 0v32H38z" />}
      <path fill={TOPS[(n >>> 7) % TOPS.length]} d="M30 112c0-20 14-26 30-26s30 6 30 26z" /><path fill={SKIN[n % SKIN.length]} d="M53 76h14v14q-7 6-14 0z" />
      <circle fill={SKIN[n % SKIN.length]} cx="60" cy="64" r="17" />
      <path fill="#1d1512" d={hair === 2 ? "M42 62c-3-30 40-32 36 0-4-10-12-13-18-13s-14 3-18 13z" : "M42 63c-2-26 38-28 36 0-6-3-10-8-12-13-5 7-14 10-24 13z"} />
      {hair === 1 && <circle fill="#1d1512" cx="60" cy="40" r="8" />}
      <path d="M54 71q6 5 12 0" fill="none" stroke="#2b1710" strokeWidth="2" strokeLinecap="round" /><circle cx="54" cy="64" r="1.8" fill="#2b1710" /><circle cx="66" cy="64" r="1.8" fill="#2b1710" />
      {p.tidy >= 4 && <><path fill="#3f9b57" d="M27 100c-9-8-6-18-2-22 2 6 4 10 4 14 2-7 6-9 9-9 0 8-3 14-7 17z" /><path fill="#d4502f" d="M22 99h16l-3 13H25z" /></>}
      <path className="shade" d="M6 112h108v11H6z" />
    </svg>
  );
}
