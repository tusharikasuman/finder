import { isCity } from "@/lib/types";
import Link from "next/link";
import { currentUser } from "@/lib/session";
import Checker from "./checker";

export default async function Agreement({ searchParams }: { searchParams: Promise<{ city?: string }> }) {
  const { city } = await searchParams;
  return (
    <>
      <section className="band hero"><h1>Check your rent agreement before you sign</h1>
        <p className="lead">Upload your rent agreement. You&rsquo;ll get the key terms, the clauses to push back on and what to ask for instead.</p></section>
      {await currentUser() ? <Checker city={isCity(city) ? city : undefined} />
        : <section className="band"><p className="lead">Sign in to check an agreement. You get five checks an hour.</p>
          <Link className="button" href={`/signin?next=${encodeURIComponent("/agreement" + (isCity(city) ? `?city=${city}` : ""))}`}>Sign in or join</Link></section>}
    </>
  );
}
