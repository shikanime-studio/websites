import { Roles } from "@shikanime-studio/accounts-sdk/roles";
import {
  NotAnAdmin,
  RoleUnknown,
} from "@shikanime-studio/fade-sdk/shared-module";
import { Effect } from "effect";

/** Whether someone looks after the studio, as Accounts says right now. */
export const isAdmin = Effect.fnUntraced(function* (person: string) {
  const { roleOf } = yield* Roles;
  const role = yield* roleOf(person).pipe(
    Effect.tapError((error) => Effect.logWarning("No role", error)),
    Effect.mapError(() => new RoleUnknown()),
  );
  return role === "admin";
});

/** Closed when in doubt: nothing happens before Accounts says that they may. */
export const adminOnly = Effect.fnUntraced(function* (person: string) {
  if (!(yield* isAdmin(person))) return yield* new NotAnAdmin();
});
