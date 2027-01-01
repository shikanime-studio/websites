import type { GivenRole } from "@shikanime-studio/fade-sdk/roles";
import { useAtomSet } from "@effect/atom-react";
import { useState } from "react";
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
  const [asked, setAsked] = useState<string | null>(null);
  /** One at a time, so that the row that it is about can show it. */
  const changeOf = (id: string, ask: Parameters<typeof change>[0]) => {
    setAsked(id);
    return change(ask);
  };
  return {
    isChanging,
    /** The person, or the invitation, that is being changed. */
    changing: isChanging ? asked : null,
    changeRole: (person: string, role: GivenRole) =>
      changeOf(person, () =>
        setRole({
          payload: { project, person, role },
          reactivityKeys: Projects,
        }),
      ),
    removePerson: (person: string) =>
      changeOf(person, () =>
        remove({ payload: { project, person }, reactivityKeys: Projects }),
      ),
    cancelInvitation: (invitation: string) =>
      changeOf(invitation, () =>
        cancel({ payload: { invitation }, reactivityKeys: Projects }),
      ),
  };
}
