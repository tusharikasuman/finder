import type { DatabaseSync } from "node:sqlite";
import sharp from "sharp";
import { VISIBLE } from "./db.ts";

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
export function addPhoto(d: DatabaseSync, owner: string, listing: string, p: { full: Buffer; thumb: Buffer }) {
  const id = crypto.randomUUID();
  const r = d.prepare(
    `INSERT INTO photos (id, listing_id, full, thumb) SELECT ?, id, ?, ? FROM listings
     WHERE id = ? AND owner_id = ? AND (SELECT count(*) FROM photos WHERE listing_id = listings.id) < ${MAX_PHOTOS}`,
  ).run(id, p.full, p.thumb, listing, owner);
  return Number(r.changes) ? id : null;
}
export const photoIds = (d: DatabaseSync, listing: string) =>
  (d.prepare("SELECT id FROM photos WHERE listing_id = ? ORDER BY n").all(listing) as { id: string }[]).map((r) => r.id);

/** Follows the home: hidden or taken homes show their photos only to the owner. */
export const readPhoto = (d: DatabaseSync, id: string, size: "full" | "thumb", viewer = "") =>
  (d.prepare(`SELECT p.${size} AS data FROM photos p JOIN listings ON listings.id = p.listing_id WHERE p.id = ? AND ((${VISIBLE}) OR owner_id = ?)`).get(id, viewer) as { data: Uint8Array } | undefined)?.data;

export const deletePhoto = (d: DatabaseSync, owner: string, id: string) =>
  d.prepare("DELETE FROM photos WHERE id = ? AND listing_id IN (SELECT id FROM listings WHERE owner_id = ?)").run(id, owner);
