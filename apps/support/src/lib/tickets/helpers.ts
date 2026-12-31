import type {
  LinkedAccounts,
  ReadingDb,
} from "@shikanime-studio/foundation/news/teller";
import { Roles } from "@shikanime-studio/accounts-sdk/roles";
import { accountsIdsOf } from "@shikanime-studio/foundation/news/teller";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { RolesUnknown } from "@shikanime-studio/support-sdk/contract";
import { Effect } from "effect";

/** What Accounts has to allow someone, to treat the tickets of others. */
const right = "ticket:treat";

const unknown = <A, E, R>(asked: Effect.Effect<A, E, R>) =>
  asked.pipe(
    Effect.tapError((error) =>
      Effect.logWarning("Accounts did not say who may treat tickets", error),
    ),
    Effect.mapError(() => new RolesUnknown()),
  );

/** The id in Accounts of someone of this app. Null if they never came by it. */
export const accountsIdOf = (
  db: ReadingDb,
  table: LinkedAccounts,
  userId: string,
) =>
  Effect.map(
    Effect.promise(() => accountsIdsOf(db, table, [userId])),
    ([id = null]) => id,
  );

/**
 * The id in Accounts of someone who may treat tickets, or null. Accounts is
 * asked each time, so that who gave up the role is out at once.
 */
export const helperIdOf = Effect.fn("helperIdOf")(function* (
  db: ReadingDb,
  table: LinkedAccounts,
  userId: string,
) {
  const id = yield* accountsIdOf(db, table, userId);
  // Nobody that Accounts knows, so there is nothing to ask it.
  if (id === null) return null;
  const { may } = yield* Roles;
  return (yield* unknown(may(id, right))) ? id : null;
});

/** Refuses everyone else, also while Accounts can't be asked. */
export const onlyHelper = Effect.fn("onlyHelper")(function* (
  ...who: Parameters<typeof helperIdOf>
) {
  return (yield* helperIdOf(...who)) ?? (yield* new NotAuthorized());
});

/** Everyone who may treat tickets. */
export const helpers = Effect.gen(function* () {
  return yield* unknown((yield* Roles).whoMay(right));
});
