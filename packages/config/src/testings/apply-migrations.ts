import { readdirSync, readFileSync } from "node:fs";
import { unstable_splitSqlQuery as statementsOf } from "wrangler";

/** What is needed of a database that Cloudflare runs. */
interface Batching<Statement> {
  prepare: (sql: string) => Statement;
  batch: (statements: Statement[]) => Promise<unknown>;
}

/** Runs the migrations in a folder, each all or nothing, as Wrangler does. */
export async function applyMigrations<Statement>(
  database: Batching<Statement>,
  folder: URL,
): Promise<void> {
  const files = readdirSync(folder).filter((name) => name.endsWith(".sql"));
  for (const name of files.sort()) {
    const sql = readFileSync(new URL(name, folder), "utf8");
    await database.batch(
      statementsOf(sql).map((statement) => database.prepare(statement)),
    );
  }
}
