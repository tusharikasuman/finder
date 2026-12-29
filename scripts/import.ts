// Adds homes from a spreadsheet: npm run import -- data/homes.csv [--check]
import { existsSync, readFileSync } from "node:fs";
import { importHomes, openAppDb } from "../lib/db.ts";
import { readHomes } from "../lib/import.ts";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const args = process.argv.slice(2), file = args.find((a) => !a.startsWith("--"));
if (!file) { console.error("Say which file: npm run import -- data/homes.csv"); process.exit(1); }
const { homes, errors } = readHomes(readFileSync(file, "utf8"));
if (errors.length) {
  console.error(`Nothing was added. Fix these first:\n\n${errors.join("\n")}`);
  process.exit(1);
}
if (args.includes("--check")) console.log(`All good: ${homes.length} homes ready to add.`);
else {
  const d = await openAppDb();
  const r = await importHomes(d, homes);
  await d.close();
  console.log(`Added ${r.added}, updated ${r.updated}. ${homes.filter((h) => h.taken).length} marked as not available.`);
}
