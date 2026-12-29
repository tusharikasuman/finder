import sharp from "sharp";
import { VISIBLE } from "./db.ts";
import type { Db } from "./pg.ts";

export const MAX_PHOTOS = 6;
export const MAX_PHOTO_BYTES = 15 * 1024 * 1024;

/**
 * Re-encodes an upload as two WebP sizes, or null if it isn't a photo we accept.
 * Re-encoding drops all metadata, including the GPS position phones store in photos.
 */
export async function preparePhoto(input: Buffer) {
  try {
    const open = () => sharp(input, { limitInputPixels: 120_000_000 }).rotate();
    const { format } = await open().metadata();
    if (!["jpeg", "png", "webp"].includes(format ?? "")) return null;
    const size = (w: number, quality: number) => open().resize(w, w, { fit: "inside", withoutEnlargement: true }).webp({ quality }).toBuffer();
    const full = await size(1600, 80);
    return { full, thumb: await size(640, 72) };
  } catch {
    return null; // damaged, or far too many pixels
  }
}

/** Null when the home isn't the owner's or already has the maximum. */
export const addPhoto = (db: Db, owner: string, listing: string, p: { full: Buffer; thumb: Buffer }) => db.tx(async (d) => {
  // Holding the home makes uploads sent together take turns, so they can't pass the limit.
  if (!(await d.get("SELECT 1 FROM listings WHERE id = ? AND owner_id = ? FOR UPDATE", listing, owner))) return null;
  if ((await photoIds(d, listing)).length >= MAX_PHOTOS) return null;
  const id = crypto.randomUUID();
  await d.run('INSERT INTO photos (id, listing_id, "full", thumb) VALUES (?, ?, ?, ?)', id, listing, p.full, p.thumb);
  return id;
});
export const photoIds = async (d: Db, listing: string) =>
  (await d.all<{ id: string }>("SELECT id FROM photos WHERE listing_id = ? ORDER BY n", listing)).map((r) => r.id);

/** Follows the home: hidden or taken homes show their photos only to the owner. */
export const readPhoto = async (d: Db, id: string, size: "full" | "thumb", viewer = "") =>
  (await d.get<{ data: Uint8Array }>(`SELECT p."${size}" AS data FROM photos p JOIN listings ON listings.id = p.listing_id WHERE p.id = ? AND ((${VISIBLE}) OR owner_id = ?)`, id, viewer))?.data;

export const deletePhoto = (d: Db, owner: string, id: string) =>
  d.run("DELETE FROM photos WHERE id = ? AND listing_id IN (SELECT id FROM listings WHERE owner_id = ?)", id, owner);
