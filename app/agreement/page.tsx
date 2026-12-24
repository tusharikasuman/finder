import { isCity } from "@/lib/types";
import Checker from "./checker";

export default async function Agreement({ searchParams }: { searchParams: Promise<{ city?: string }> }) {
  const { city } = await searchParams;
  return (
    <>
      <section className="band hero"><h1>Check your rent agreement before you sign</h1>
        <p className="lead">Upload your rent agreement. You&rsquo;ll get the key terms, the clauses to push back on and what to ask for instead.</p></section>
      <Checker city={isCity(city) ? city : undefined} />
    </>
  );
}
