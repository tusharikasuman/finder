import Link from "next/link";
import { notFound } from "next/navigation";
import { db, getListing } from "@/lib/db";
import { KINDS } from "@/lib/types";
import { FURNISHING, GENDER, inr } from "@/lib/format";

export default async function ListingPage({ params }: { params: Promise<{ id: string }> }) {
  const h = getListing(db(), (await params).id);
  if (!h) notFound();
  const months = h.deposit / h.rent;
  return (
    <>
      <section className="band hero">
        <p><Link href={`/?city=${h.city}`}>All homes in {h.city}</Link></p>
        <h1>{h.title}</h1>
        <p className="lead">{h.locality}, {h.city}. Near {h.hub}.</p>
      </section>
      <section className="band two">
        <div>
          <p className="lead">{h.about}</p>
          <p className="tags"><span>{KINDS[h.kind]}</span><span>{GENDER[h.gender]}</span><span>{FURNISHING[h.furnishing]}</span>{h.meals ? <span>Meals included</span> : null}{h.amenities.split(",").map((a) => <span key={a}>{a}</span>)}{h.id.startsWith("demo-") && <span className="sample">Sample</span>}</p>
          <h2>Next steps</h2>
          <p>{h.kind === "flat" && <><Link href={`/flatmates?city=${h.city}`}>Find someone to split it with</Link><br /></>}
            <Link href={`/agreement?city=${h.city}`}>Check the agreement before you sign</Link></p>
        </div>
        <div>
          <h2>Cash you need to move in</h2>
          <table><tbody>
            <tr><td>First month&rsquo;s rent</td><td>{inr(h.rent)}</td></tr>
            <tr><td>Deposit ({Number(months.toFixed(1))} {months === 1 ? "month" : "months"})</td><td>{inr(h.deposit)}</td></tr>
            <tr><td>Brokerage</td><td>{h.brokerage ? inr(h.brokerage) : "None"}</td></tr>
            <tr className="sum"><td>Total</td><td>{inr(h.rent + h.deposit + h.brokerage)}</td></tr>
          </tbody></table>
        </div>
      </section>
    </>
  );
}
