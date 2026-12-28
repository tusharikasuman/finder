// Adds homes from a spreadsheet: npm run import -- data/homes.csv [--check]
import { readFileSync } from "node:fs";
import { importHomes, openDb } from "../lib/db.ts";
import { readHomes } from "../lib/import.ts";

const args = process.argv.slice(2), file = args.find((a) => !a.startsWith("--"));
if (!file) { console.error("Say which file: npm run import -- data/homes.csv"); process.exit(1); }
const { homes, errors } = readHomes(readFileSync(file, "utf8"));
if (errors.length) {
  console.error(`Nothing was added. Fix these first:\n\n${errors.join("\n")}`);
  process.exit(1);
}
if (args.includes("--check")) console.log(`All good: ${homes.length} homes ready to add.`);
else {
  const r = importHomes(openDb(process.env.DB_PATH || "data/app.db"), homes);
  console.log(`Added ${r.added}, updated ${r.updated}. ${homes.filter((h) => h.taken).length} marked as not available.`);
}
