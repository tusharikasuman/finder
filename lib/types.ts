export const CITIES = ["Gurugram", "Delhi", "Bangalore", "Hyderabad", "Pune"] as const;
export type City = (typeof CITIES)[number];
export const isCity = (v: unknown): v is City => CITIES.includes(v as City);

export const KINDS = { pg: "PG", flat: "Whole flat", room: "Room in a flat" } as const;
export type Kind = keyof typeof KINDS;

export type Listing = {
  id: string; city: City; locality: string; hub: string; kind: Kind; title: string;
  rent: number; deposit: number; brokerage: number;
  gender: "any" | "women" | "men"; furnishing: "full" | "semi" | "none";
  meals: number; amenities: string; about: string;
  cover?: string | null; // id of the first photo
  confirmed?: number | null; // when the owner last said it's available
  vacant?: number | null; // free beds, for PGs that list their room types
  options?: number; // room types with a free bed
};

/** A PG's room type. For these PGs the listing's own rent and deposit are the cheapest free option's. */
export type Room = { beds: number; rent: number; deposit: number; vacant: number };
export const SHARING: Record<number, string> = { 1: "Single room", 2: "Double sharing", 3: "Triple sharing", 4: "Four or more sharing" };

export const AMENITIES = ["Wi-Fi", "AC", "Lift", "Parking", "Power backup", "Washing machine", "Laundry", "Housekeeping", "Cook", "Security", "Gym", "Balcony", "Terrace"] as const;

export type Habits = {
  city: City;
  gender: "woman" | "man" | "other";
  wants: "any" | "woman" | "man" | "other";
  budget: number;
  food: "veg" | "egg" | "nonveg";
  vegHome: number; // 1 = needs a vegetarian kitchen
  smoking: "never" | "outside" | "home";
  sleep: "early" | "late";
  tidy: number; // 1 relaxed .. 5 spotless
  guests: "rarely" | "sometimes" | "often";
};
export type Profile = Habits & { id: string; name: string; work: string; about: string; demo: number };
