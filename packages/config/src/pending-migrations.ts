import { Schema } from "effect";

/** What `wrangler d1 execute --json` prints, for the names that were applied. */
const Applied = Schema.fromJsonString(
  Schema.NonEmptyArray(
    Schema.Struct({
      results: Schema.Array(Schema.Struct({ name: Schema.NonEmptyString })),
    }),
  ),
);

const readApplied = Schema.decodeUnknownSync(Applied);

/** The table in which Wrangler writes down each migration that it applied. */
export const askApplied = "SELECT name FROM d1_migrations";

/** The names of the migrations that a database had, from Wrangler's answer. */
export const appliedIn = (answer: string): string[] =>
  readApplied(answer).flatMap(({ results }) => results.map(({ name }) => name));

/** The migrations of a folder that a database didn't have yet, in order. */
export function pendingAmong(
  files: readonly string[],
  applied: readonly string[],
): string[] {
  const done = new Set(applied);
  return files
    .filter((name) => name.endsWith(".sql") && !done.has(name))
    .sort();
}
