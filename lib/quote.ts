const flat = (s: string) => s.replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\s+/g, " ").trim().toLowerCase();

/** True when every part of the quote (split on ellipses) really appears in the text. */
export function quoteFound(text: string, quote: string) {
  const hay = flat(text);
  const parts = flat(quote).replace(/^"|"$/g, "").split(/\.{3}|\u2026/).map((p) => p.trim()).filter(Boolean);
  return parts.length > 0 && parts.every((p) => hay.includes(p));
}
