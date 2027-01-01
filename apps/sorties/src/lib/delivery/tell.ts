import { Database } from "@shikanime-studio/platform";
import { eq } from "drizzle-orm";
import { Effect } from "effect";
import * as schema from "../../schema";
import { membersOf } from "../database";
import { sortieNews, Teller } from "../news/news";

/** Tells everyone else on a sortie that there are files. */
export const tellOthers = Effect.fnUntraced(function* (
  sortieId: string,
  userId: string,
) {
  const db = yield* Database.Database;
  const [sortie] = yield* Effect.promise(() =>
    db.select().from(schema.sorties).where(eq(schema.sorties.id, sortieId)),
  );
  if (!sortie) return;
  const members = yield* Effect.promise(() => membersOf(db, sortie));
  const tell = yield* Teller;
  yield* tell(
    members.flatMap(({ id }) => (id === userId ? [] : [id])),
    sortieNews("files_ready", sortie),
  );
});
