import { isCity } from "@/lib/types";
import { currentUser } from "@/lib/session";
import Gate from "../gate";
import Checker from "./checker";

export default async function Agreement({ searchParams }: { searchParams: Promise<{ city?: string }> }) {
  const { city } = await searchParams;
  const user = await currentUser();
  return (
    <>
      <section className="band hero"><h1>Check your rent agreement before you sign</h1>
        <p className="lead">Upload your rent agreement. You&rsquo;ll get the key terms, the clauses to push back on and what to ask for instead.</p></section>
      {user?.verified ? <Checker city={isCity(city) ? city : undefined} />
        : <Gate user={user} next={"/agreement" + (isCity(city) ? `?city=${city}` : "")} why="You need a confirmed account to check an agreement. You get five checks an hour." />}
    </>
  );
}
