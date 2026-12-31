import { CurrentUser, Visitor } from "@shikanime-studio/sdk/session";
import { SupportRpcs } from "@shikanime-studio/support-sdk/contract";
import { Clock, Effect } from "effect";
import { createD1Database } from "../lib/db";
import { isAdmin, onlyAdmin } from "../lib/feedback/admin";
import { listFeedback, markFeedback } from "../lib/feedback/feedback";
import { accounts } from "../schema";

export const handlersLayer = SupportRpcs.toLayer({
  getPart: () =>
    Effect.gen(function* () {
      const person = yield* Visitor;
      if (person === null) return "visitor" as const;
      return (yield* isAdmin(createD1Database(), accounts, person.id))
        ? ("admin" as const)
        : ("visitor" as const);
      // It only shows a link. The inbox itself says when Accounts is away.
    }).pipe(
      Effect.catchTag("AdminsUnknown", () =>
        Effect.succeed("visitor" as const),
      ),
    ),
  listFeedback: ({ state }) =>
    Effect.gen(function* () {
      const { id } = yield* CurrentUser;
      const db = createD1Database();
      yield* onlyAdmin(db, accounts, id);
      return yield* Effect.promise(() => listFeedback(db, state));
    }),
  markFeedback: ({ id, state }) =>
    Effect.gen(function* () {
      const person = yield* CurrentUser;
      const db = createD1Database();
      yield* onlyAdmin(db, accounts, person.id);
      const now = new Date(yield* Clock.currentTimeMillis);
      yield* Effect.promise(() => markFeedback(db, id, state, now));
    }),
});
