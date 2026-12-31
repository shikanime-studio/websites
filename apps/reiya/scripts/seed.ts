import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { openDatabase } from "./seed/database";
import { addRelations } from "./seed/relations";
import { statementsOf } from "./seed/statements";
import { addThings } from "./seed/things";

/** Makes up what Reiya shows in development, as one file of SQL. */
async function main() {
  console.error("🌱 Generating seed data...");
  const { sqlite, db } = openDatabase();
  await addThings(db);
  await addRelations(db);
  const file = join(tmpdir(), `seed-${String(Date.now())}.sql`);
  writeFileSync(file, await statementsOf(sqlite, db));
  // `pnpm db:seed` captures stdout to find the file it must execute, so this
  // one line *is* the program's output.
  process.stdout.write(`${file}\n`);
}

await main();
