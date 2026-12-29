import { limiter } from "@/lib/auth";
import { db, ownListings } from "@/lib/db";
import { addPhoto, MAX_PHOTO_BYTES, MAX_PHOTOS, preparePhoto } from "@/lib/photos";
import { currentUser } from "@/lib/session";

const perUser = limiter(60, 3_600_000);
const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return fail("Sign in to add photos.", 401);
  if (Number(req.headers.get("content-length") ?? 0) > MAX_PHOTO_BYTES + 100_000) return fail("That photo is over 15 MB.", 413);
  let form: FormData;
  try { form = await req.formData(); } catch { return fail("Choose a photo.", 400); }
  const listing = String(form.get("listing"));
  const file = form.get("file");
  if (!(file instanceof File)) return fail("Choose a photo.", 400);
  if (file.size > MAX_PHOTO_BYTES) return fail("That photo is over 15 MB.", 413);
  if (!(await ownListings(await db(), user.id)).some((h) => h.id === listing)) return fail("That home isn't yours.", 404);
  if (!perUser(user.id)) return fail("Too many uploads this hour. Try again later.", 429);
  const photo = await preparePhoto(Buffer.from(await file.arrayBuffer()));
  if (!photo) return fail("Use a JPG, PNG or WebP photo.", 415);
  const id = await addPhoto(await db(), user.id, listing, photo);
  return id ? Response.json({ id }) : fail(`A home can have up to ${MAX_PHOTOS} photos.`, 409);
}
