import Link from "next/link";
import { notFound } from "next/navigation";
import { db, ownListings } from "@/lib/db";
import { MAX_PHOTOS, photoIds } from "@/lib/photos";
import { requireUser } from "@/lib/session";
import { removePhoto } from "../actions";
import Uploader from "./uploader";

export default async function Photos({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id = "" } = await searchParams;
  const user = await requireUser(`/post/photos?id=${encodeURIComponent(id)}`);
  const h = (await ownListings(await db(), user.id)).find((o) => o.id === id);
  if (!h) notFound();
  const photos = await photoIds(await db(), h.id);
  return (
    <>
      <section className="band hero"><h1>Add photos</h1>
        <p className="lead">{h.title}. Up to {MAX_PHOTOS} photos, and the first one shows in search. We remove the location your phone saves in them.</p></section>
      <section className="band">
        <Uploader listing={h.id} room={MAX_PHOTOS - photos.length} />
        <ul className="photos">{photos.map((p, i) => (
          <li key={p}><img src={`/photos/${p}?s=thumb`} alt={`Photo ${i + 1}`} />
            <form action={removePhoto}><input type="hidden" name="id" value={p} /><input type="hidden" name="listing" value={h.id} /><button className="plain" aria-label={`Remove photo ${i + 1}`}>Remove</button></form></li>
        ))}</ul>
        <Link className="button" href={`/listing/${h.id}`}>{photos.length ? "See your home" : "Skip for now"}</Link>
      </section>
    </>
  );
}
