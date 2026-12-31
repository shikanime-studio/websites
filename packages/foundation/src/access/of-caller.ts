import type { Access } from "@shikanime-studio/sdk/scopes";
import type { AccessOptions } from "./access-token";
import { CurrentUser } from "@shikanime-studio/sdk/session";
import { Effect } from "effect";
import { findAccess } from "./access-token";
import { AccountsAway, NotAllowed } from "./contract";

/** What who asks this app's server allowed it to do in another one. */
export const accessOfCaller = Effect.fnUntraced(function* (
  options: AccessOptions,
  access: Access,
) {
  const { id } = yield* CurrentUser;
  const found = yield* Effect.catch(findAccess(options, access, id), (cause) =>
    Effect.andThen(
      Effect.logError(`Accounts gave no access for ${access}`, cause),
      new AccountsAway(),
    ),
  );
  return found ?? (yield* new NotAllowed());
});
