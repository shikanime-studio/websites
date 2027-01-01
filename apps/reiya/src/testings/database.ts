import { migrated } from "@shikanime-studio/config/migrations";
import { Database } from "@shikanime-studio/platform";
import { openMemory } from "@shikanime-studio/platform/memory";
import { Layer } from "effect";

/** The database of Reiya, empty, in memory. */
export function openDatabase() {
  const { sqlite } = migrated();
  const db = openMemory(sqlite);
  const all = (query: string) =>
    sqlite
      .prepare(query)
      .all()
      .map((row) => ({ ...row }));
  return { sqlite, db, layer: Layer.succeed(Database.Database, db), all };
}
