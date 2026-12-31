import { existsSync, readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import * as schema from "../../src/schema";

const sqlFilesIn = (folder: string) =>
  readdirSync(folder)
    .filter((name) => name.endsWith(".sql"))
    .sort();

/** Runs one statement. The others still count when it does not work. */
function attempt(sqlite: DatabaseSync, statement: string, file: string) {
  try {
    sqlite.exec(statement);
  } catch (cause) {
    console.error(`Warning executing a statement of ${file}:`, cause);
  }
}

/** Runs every file of a folder, whose statements are kept apart by `between`. */
function runFolder(sqlite: DatabaseSync, folder: string, between: string) {
  if (!existsSync(folder)) {
    console.error(`⚠️ There is no folder ${folder}.`);
    return;
  }
  for (const file of sqlFilesIn(folder)) {
    const statements = readFileSync(`${folder}/${file}`, "utf8")
      .split(between)
      .filter((statement) => statement.trim() !== "");
    for (const statement of statements) attempt(sqlite, statement, file);
  }
}

const tablesIn = (sqlite: DatabaseSync) =>
  drizzle(
    async (query, values, method) => {
      const statement = sqlite.prepare(query);
      if (method === "run") {
        statement.run(...values);
        return { rows: [] };
      }
      statement.setReturnArrays(true);
      return { rows: statement.all(...values) };
    },
    { schema },
  );
export type Tables = ReturnType<typeof tablesIn>;

/** Reiya's database in memory, with what the studio wrote in `seeds`. */
export function openDatabase() {
  const sqlite = new DatabaseSync(":memory:");
  runFolder(sqlite, "./migrations", "--> statement-breakpoint");
  runFolder(sqlite, "./seeds", ";");
  return { sqlite, db: tablesIn(sqlite) };
}
