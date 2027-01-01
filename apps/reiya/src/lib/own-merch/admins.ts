import { Roles } from "@shikanime-studio/accounts-sdk/roles";
import { NotAnAdmin, RoleUnknown } from "@shikanime-studio/reiya-sdk/own-merch";
import { Effect } from "effect";

/** Closed when in doubt: nothing happens before Accounts says that they may. */
export const adminOnly = Effect.fnUntraced(function* (person: string) {
  const { roleOf } = yield* Roles;
  const role = yield* roleOf(person).pipe(
    Effect.tapError((error) => Effect.logWarning("No role", error)),
    Effect.mapError(() => new RoleUnknown()),
  );
  if (role !== "admin") return yield* new NotAnAdmin();
});
