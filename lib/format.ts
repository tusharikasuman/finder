export const inr = (n: number) => "₹" + n.toLocaleString("en-IN");
export const GENDER = { any: "Open to all", women: "Women only", men: "Men only" } as const;
export const FURNISHING = { full: "Fully furnished", semi: "Semi-furnished", none: "Unfurnished" } as const;
/** "today", "yesterday" or "5 days ago". */
export const ago = (then: number, now = Date.now()) => {
  const days = Math.floor((now - then) / 86_400_000);
  return days < 1 ? "today" : days === 1 ? "yesterday" : `${days} days ago`;
};
