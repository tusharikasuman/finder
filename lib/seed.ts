import type { Listing, Profile } from "./types.ts";

// Made-up homes and people so the app is usable before real ones exist.
// Localities and tech hubs are real; rents are rough placeholders.
type L = [Listing["city"], string, string, Listing["kind"], string, number, number, number, Listing["gender"], Listing["furnishing"], number, string, string];
const listings: L[] = [
  ["Gurugram", "DLF Phase 3", "Cyber City", "pg", "Single room PG near the Rapid Metro", 16500, 16500, 0, "any", "full", 1, "Wi-Fi,Laundry,Power backup,Housekeeping", "Private room with attached bath. Breakfast and dinner on weekdays, all meals on weekends."],
  ["Gurugram", "Sector 48", "Sohna Road", "flat", "2BHK in a gated society", 38000, 76000, 38000, "any", "semi", 0, "Lift,Parking,Security,Power backup", "Sixth floor, two balconies, wardrobes and modular kitchen in place. Splits well between two people."],
  ["Gurugram", "Sector 43", "Golf Course Road", "room", "Room in a 3BHK with two others", 21000, 42000, 0, "women", "full", 0, "Wi-Fi,Cook,Lift,Washing machine", "Own bathroom, shared living room. Current flatmates work in consulting and design."],
  ["Gurugram", "Sector 21", "Udyog Vihar", "pg", "Double sharing PG with meals", 9500, 9500, 0, "men", "full", 1, "Wi-Fi,Laundry,Housekeeping", "Two to a room, three meals a day, gate open until 11 pm."],
  ["Delhi", "Saket", "Okhla", "room", "Sunny room in a 2BHK", 19000, 38000, 0, "any", "semi", 0, "Wi-Fi,Balcony,Washing machine", "Second floor of a builder flat, short walk to the Yellow Line metro."],
  ["Delhi", "Laxmi Nagar", "Connaught Place", "pg", "Triple sharing PG by the metro", 7500, 7500, 0, "women", "full", 1, "Wi-Fi,Laundry,Security", "Direct Blue Line to Connaught Place. Vegetarian meals, study room on the terrace."],
  ["Delhi", "Dwarka Sector 12", "Aerocity", "flat", "1BHK in a quiet society", 22000, 44000, 22000, "any", "semi", 0, "Lift,Parking,Security", "Good for one person or a couple. Park-facing with covered parking."],
  ["Delhi", "Hauz Khas", "Connaught Place", "flat", "Compact studio with terrace access", 27000, 54000, 13500, "any", "full", 0, "Wi-Fi,Terrace,AC", "Top floor studio, furnished down to the pans. No lift, three flights up."],
  ["Bangalore", "HSR Layout", "Outer Ring Road", "room", "Room in a 3BHK, Sector 2", 20000, 80000, 0, "any", "full", 0, "Wi-Fi,Cook,Washing machine,Power backup", "Two product people looking for a third. Cook comes twice a day."],
  ["Bangalore", "Whitefield", "ITPL", "flat", "2BHK near the Purple Line", 36000, 180000, 36000, "any", "semi", 0, "Lift,Gym,Parking,Security", "Large society with a pool. Five months' deposit, so negotiate before you sign."],
  ["Bangalore", "Koramangala 5th Block", "Koramangala", "pg", "Single room PG with workspace", 18000, 36000, 0, "women", "full", 1, "Wi-Fi,Housekeeping,Laundry,Power backup", "Desk and chair in every room, shared kitchen on each floor."],
  ["Bangalore", "Electronic City Phase 1", "Electronic City", "pg", "Double sharing PG near the campus gates", 8500, 17000, 0, "men", "full", 1, "Wi-Fi,Laundry,Parking", "Three meals a day and two-wheeler parking."],
  ["Hyderabad", "Gachibowli", "Financial District", "flat", "2BHK with a lake view", 34000, 68000, 17000, "any", "semi", 0, "Lift,Gym,Parking,Security", "Eleventh floor, cross-ventilated, piped gas."],
  ["Hyderabad", "Madhapur", "HITEC City", "pg", "Single room PG, walk to work", 14000, 14000, 0, "any", "full", 1, "Wi-Fi,Housekeeping,Laundry,AC", "South and North Indian meals. Ten notice days if you leave."],
  ["Hyderabad", "Kondapur", "HITEC City", "room", "Room in a 3BHK with a big kitchen", 15000, 30000, 0, "women", "full", 0, "Wi-Fi,Washing machine,Lift", "Two flatmates who cook most nights. Attached bathroom."],
  ["Hyderabad", "Kukatpally", "HITEC City", "flat", "1BHK close to the metro", 16000, 32000, 8000, "any", "none", 0, "Parking,Security", "Unfurnished, freshly painted, water supply round the clock."],
  ["Pune", "Hinjewadi Phase 1", "Hinjewadi IT Park", "pg", "Double sharing PG with shuttle", 9000, 18000, 0, "any", "full", 1, "Wi-Fi,Laundry,Housekeeping", "Shared rooms with a morning shuttle to the IT park."],
  ["Pune", "Kharadi", "EON IT Park", "flat", "2BHK in a new tower", 32000, 96000, 32000, "any", "semi", 0, "Lift,Gym,Parking,Power backup", "Kitchen fitted, never lived in."],
  ["Pune", "Baner", "Balewadi High Street", "room", "Room in a 2BHK with a balcony", 17000, 34000, 0, "men", "full", 0, "Wi-Fi,Cook,Balcony", "Flatmate is a designer who works from home three days a week."],
  ["Pune", "Viman Nagar", "EON IT Park", "room", "Room for a woman in a 3BHK", 16000, 48000, 0, "women", "full", 0, "Wi-Fi,Washing machine,Security", "Tree-lined lane, cafes downstairs, airport close by."],
];
export const LISTINGS: Listing[] = listings.map((l, i) => ({
  id: `demo-${i + 1}`, city: l[0], locality: l[1], hub: l[2], kind: l[3], title: l[4], rent: l[5], deposit: l[6],
  brokerage: l[7], gender: l[8], furnishing: l[9], meals: l[10], amenities: l[11], about: l[12],
}));

type P = [Profile["city"], string, string, Profile["gender"], Profile["wants"], number, Profile["food"], number, Profile["smoking"], Profile["sleep"], number, Profile["guests"], string];
const people: P[] = [
  ["Gurugram", "Ananya", "Consultant, Cyber City", "woman", "woman", 22000, "egg", 0, "never", "early", 4, "sometimes", "Travels two weeks a month, runs on weekends."],
  ["Gurugram", "Kabir", "Backend engineer", "man", "any", 18000, "nonveg", 0, "outside", "late", 3, "often", "Plays guitar, uses headphones after ten."],
  ["Gurugram", "Rhea", "Product designer", "woman", "any", 25000, "veg", 1, "never", "late", 4, "rarely", "Works from home, keeps too many plants."],
  ["Gurugram", "Dev", "Analyst, Udyog Vihar", "man", "man", 14000, "veg", 0, "never", "early", 3, "sometimes", "First job, first flat, decent cook."],
  ["Delhi", "Meher", "Journalist", "woman", "woman", 20000, "nonveg", 0, "outside", "late", 3, "often", "Odd hours, good stories."],
  ["Delhi", "Arjun", "UPSC aspirant", "man", "man", 9000, "veg", 1, "never", "early", 4, "rarely", "Needs quiet on weekdays."],
  ["Delhi", "Sana", "Lawyer, Saket", "woman", "any", 24000, "nonveg", 0, "never", "early", 5, "rarely", "Label-maker owner."],
  ["Delhi", "Ishaan", "Video editor", "man", "any", 17000, "egg", 0, "home", "late", 2, "often", "Relaxed about most things."],
  ["Bangalore", "Nikhil", "Data engineer, ORR", "man", "any", 20000, "nonveg", 0, "never", "late", 3, "sometimes", "Board games on Fridays."],
  ["Bangalore", "Tara", "PM at a startup", "woman", "any", 26000, "egg", 0, "never", "early", 4, "sometimes", "Cycles to work, up by six."],
  ["Bangalore", "Lakshmi", "QA lead, ITPL", "woman", "woman", 18000, "veg", 1, "never", "early", 5, "rarely", "Filter coffee every morning, happy to share."],
  ["Bangalore", "Rohan", "Founder, HSR", "man", "man", 24000, "nonveg", 0, "outside", "late", 2, "often", "Rarely home before nine."],
  ["Hyderabad", "Farah", "ML engineer", "woman", "woman", 17000, "nonveg", 0, "never", "late", 4, "sometimes", "Cooks biryani on Sundays."],
  ["Hyderabad", "Karthik", "SRE, HITEC City", "man", "any", 16000, "nonveg", 0, "never", "late", 3, "sometimes", "On call every third week."],
  ["Hyderabad", "Pooja", "Finance, Gachibowli", "woman", "any", 20000, "veg", 0, "never", "early", 4, "rarely", "Reads, naps, repeats."],
  ["Hyderabad", "Vikram", "Sales manager", "man", "man", 14000, "egg", 0, "home", "late", 2, "often", "Cricket on every weekend."],
  ["Pune", "Aditi", "Embedded engineer", "woman", "woman", 16000, "veg", 0, "never", "early", 4, "sometimes", "Treks most monsoon weekends."],
  ["Pune", "Omkar", "Mechanical engineer", "man", "any", 12000, "nonveg", 0, "outside", "early", 3, "sometimes", "Takes the early shuttle to Hinjewadi."],
  ["Pune", "Zoya", "UX researcher", "woman", "any", 20000, "nonveg", 0, "never", "late", 3, "often", "Hosts dinners, does the dishes."],
  ["Pune", "Siddharth", "MBA student", "man", "man", 11000, "veg", 1, "never", "late", 3, "rarely", "Exams until April, quiet until then."],
];
export const PEOPLE: Profile[] = people.map((p, i) => ({
  id: `demo-${i + 1}`, city: p[0], name: p[1], work: p[2], gender: p[3], wants: p[4], budget: p[5], food: p[6],
  vegHome: p[7], smoking: p[8], sleep: p[9], tidy: p[10], guests: p[11], about: p[12], demo: 1,
}));
