import { useAtomValue } from "@effect/atom-react";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { session as studio } from "../lib/auth-client";
import { roleOf } from "../lib/roles";

/** What the person here may do. The server decides again on every call. */
export function useRole() {
  const session = getOrElse(useAtomValue(studio.sessionAtom), () => null);
  return roleOf(session?.user.role);
}
