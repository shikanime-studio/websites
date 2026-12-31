import type {
  LinkedAccounts,
  ReadingDb,
} from "@shikanime-studio/foundation/news/teller";
import { Roles } from "@shikanime-studio/accounts-sdk/roles";
import { accountsIdsOf } from "@shikanime-studio/foundation/news/teller";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { AdminsUnknown } from "@shikanime-studio/support-sdk/contract";
import { Effect } from "effect";

/**
 * Whether someone looks after the studio, by their id in this app. Accounts is
 * asked each time, so that who gave up the role is out at once.
 */
export const isAdmin = Effect.fn("isAdmin")(function* (
  db: ReadingDb,
  table: LinkedAccounts,
  userId: string,
) {
  const [id] = yield* Effect.promise(() => accountsIdsOf(db, table, [userId]));
  // Nobody that Accounts knows, so there is nothing to ask it.
  if (id === undefined) return false;
  const { roleOf } = yield* Roles;
  const role = yield* roleOf(id).pipe(
    Effect.tapError((error) =>
      Effect.logWarning("Accounts did not say who is an admin", error),
    ),
    Effect.mapError(() => new AdminsUnknown()),
  );
  return role === "admin";
});

/** Refuses everyone else, also while Accounts can't be asked. */
export const onlyAdmin = Effect.fn("onlyAdmin")(function* (
  ...who: Parameters<typeof isAdmin>
) {
  if (!(yield* isAdmin(...who))) return yield* new NotAuthorized();
});
