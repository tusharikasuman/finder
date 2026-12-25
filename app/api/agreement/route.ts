import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { ReviewSchema, SYSTEM } from "@/lib/review";
import { quoteFound } from "@/lib/quote";
import { isCity } from "@/lib/types";
import { limiter } from "@/lib/auth";
import { currentUser } from "@/lib/session";

export const maxDuration = 300;

const MAX_FILE = 10 * 1024 * 1024;
const MAX_TEXT = 200_000;
const fail = (error: string, status: number) => Response.json({ error }, { status });

// Every check costs money: 5 an hour each, and 30 an hour across everyone in case someone makes many accounts.
const perUser = limiter(5, 3_600_000);
const overall = limiter(30, 3_600_000);

/** Trust the bytes, not the browser's claimed type. */
function sniff(b: Buffer) {
  if (b.subarray(0, 5).toString("latin1") === "%PDF-") return "application/pdf" as const;
  if (b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "image/jpeg" as const;
  if (b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return "image/png" as const;
  return null;
}

export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return fail("Sign in to check an agreement.", 401);
  if (!user.verified) return fail("Confirm your email to check an agreement.", 403);
  if (Number(req.headers.get("content-length") ?? 0) > MAX_FILE + 1024 * 1024) return fail("That file is over 10 MB.", 413);
  let form: FormData;
  try { form = await req.formData(); } catch { return fail("Send a file or the agreement text.", 400); }

  const city = form.get("city");
  if (!isCity(city)) return fail("Choose the city the home is in.", 400);

  const file = form.get("file");
  const text = String(form.get("text") ?? "").trim();
  const content: Anthropic.Beta.BetaContentBlockParam[] = [];

  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_FILE) return fail("That file is over 10 MB.", 413);
    const bytes = Buffer.from(await file.arrayBuffer());
    const type = sniff(bytes);
    if (!type) return fail("Upload a PDF, JPG or PNG. For a Word file, save it as a PDF first.", 415);
    const data = bytes.toString("base64");
    content.push(type === "application/pdf"
      ? { type: "document", source: { type: "base64", media_type: type, data } }
      : { type: "image", source: { type: "base64", media_type: type, data } });
  } else {
    if (text.length < 200) return fail("Paste the whole agreement. That's too short to check.", 400);
    if (text.length > MAX_TEXT) return fail("That text is too long. Paste only the agreement.", 413);
    content.push({ type: "document", source: { type: "text", media_type: "text/plain", data: text } });
  }
  content.push({ type: "text", text: `Review this agreement for the tenant. The home is in ${city}.` });

  if (!perUser(user.id) || !overall("all")) return fail("Too many checks this hour. Try again later.", 429);

  try {
    const res = await new Anthropic().beta.messages.parse({
      model: "claude-opus-5-6",
      max_tokens: 16000,
      thinking: { type: "adaptive" },
      output_config: { effort: "high", format: betaZodOutputFormat(ReviewSchema) },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM,
      messages: [{ role: "user", content }],
    }, { signal: req.signal });
    if (res.stop_reason !== "end_turn" || !res.parsed_output) {
      console.error("agreement review unusable, stop_reason:", res.stop_reason);
      return fail("The check didn't finish. Try again, or paste the text instead of a file.", 502);
    }
    const review = res.parsed_output;
    // Pasted text lets us check the model's quotes; for files we can't, so quoteChecked is null.
    const flags = review.flags.map((f) => ({ ...f, quoteChecked: file instanceof File && file.size > 0 ? null : quoteFound(text, f.quote) }));
    return Response.json({ ...review, flags });
  } catch (e) {
    // Log the kind of failure only: messages could echo parts of someone's agreement.
    console.error("agreement review failed:", e instanceof Error ? e.constructor.name : typeof e, e instanceof Anthropic.APIError ? e.status : "");
    if (e instanceof Anthropic.AuthenticationError) return fail("The agreement checker has no valid API key. See the README to add one.", 503);
    if (e instanceof Anthropic.RateLimitError) return fail("The checker is busy. Try again in a minute.", 429);
    if (e instanceof Anthropic.BadRequestError) return fail("The file couldn't be read. It may be password-protected, too long or damaged.", 422);
    if (e instanceof Anthropic.APIError) return fail("The checker couldn't be reached. Try again shortly.", 502);
    if (!process.env.ANTHROPIC_API_KEY) return fail("The agreement checker needs an API key. See the README to add one.", 503);
    return fail("The check didn't finish. Try again.", 502);
  }
}
