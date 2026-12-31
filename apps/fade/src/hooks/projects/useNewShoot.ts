import type {
  NewShoot,
  NewShootPerson,
} from "@shikanime-studio/fade-sdk/shoot";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { isSamePerson } from "../../lib/sharing/shoot-person";

const empty: NewShoot = { task: "photographer", characters: [], people: [] };

/** What makes a project to be a photoshoot, while it is being asked. */
export function useNewShoot() {
  const t = useWords();
  const user = useStudioUser();
  const { tooltip: offline } = useOnlineOnly();
  const [isWanted, setIsWanted] = useState(false);
  const [shoot, setShoot] = useState(empty);
  /** Others are in it, so it takes an account and a connection. */
  const whyNot = user ? offline : t("shoot.needsAccount");
  return {
    ...{ shoot, whyNot, setIsWanted },
    you: user?.name ?? "",
    isOn: isWanted && whyNot === undefined,
    change: (next: Partial<NewShoot>) =>
      setShoot((before) => ({ ...before, ...next })),
    /** Nobody is on it twice for the same thing. */
    add: (person: NewShootPerson) => {
      setShoot((before) =>
        before.people.some((one) => isSamePerson(one, person))
          ? before
          : { ...before, people: [...before.people, person] },
      );
      return true;
    },
    remove: (person: NewShootPerson) =>
      setShoot((before) => ({
        ...before,
        people: before.people.filter((one) => one !== person),
      })),
  };
}
export type NewShootAsked = ReturnType<typeof useNewShoot>;
