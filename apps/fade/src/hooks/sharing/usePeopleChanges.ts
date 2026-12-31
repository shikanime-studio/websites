import type { GivenRole } from "@shikanime-studio/fade-sdk/roles";
import { useAtomSet } from "@effect/atom-react";
import { Projects } from "../../lib/sharing/sharing-atoms";
import { Client } from "../../rpc/client";
import { useChange } from "./useChange";

/** What an owner changes about who is in a project, one change at a time. */
export function usePeopleChanges(project: string) {
  const mode = { mode: "promiseExit" } as const;
  const setRole = useAtomSet(Client.mutation("changeRole"), mode);
  const remove = useAtomSet(Client.mutation("removePerson"), mode);
  const cancel = useAtomSet(Client.mutation("cancelInvitation"), mode);
  const { change, isChanging } = useChange();
  const reactivityKeys = Projects;
  return {
    isChanging,
    changeRole: (person: string, role: GivenRole) =>
      change(() =>
        setRole({ payload: { project, person, role }, reactivityKeys }),
      ),
    removePerson: (person: string) =>
      change(() => remove({ payload: { project, person }, reactivityKeys })),
    cancelInvitation: (invitation: string) =>
      change(() => cancel({ payload: { invitation }, reactivityKeys })),
  };
}
