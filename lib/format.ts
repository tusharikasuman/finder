export const inr = (n: number) => "₹" + n.toLocaleString("en-IN");
export const GENDER = { any: "Open to all", women: "Women only", men: "Men only" } as const;
export const FURNISHING = { full: "Fully furnished", semi: "Semi-furnished", none: "Unfurnished" } as const;
