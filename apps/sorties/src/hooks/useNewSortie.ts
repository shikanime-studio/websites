import type { SortieDraft } from "../lib/draft";
import { useAtom } from "@effect/atom-react";
import { useNavigate } from "@tanstack/react-router";
import { Exit, Result } from "effect";
import { useState, useSyncExternalStore } from "react";
import { useWords } from "../i18n/messages";
import { PAGE_POLICY } from "../lib/config";
import { EMPTY_SORTIE, sortieDraftAtom } from "../lib/draft";
import { useChange } from "../lib/outbox";
import { firstWindow } from "../lib/planner/planner";
import { hasTitle, readDraft } from "../lib/sortie/request";
import { createShareToken } from "../lib/sortie/sharing";
import { useSettle } from "./useSettle";

const { studioZone } = PAGE_POLICY;
const never = () => () => {};

/** The timezone of the device: a sortie is mostly near who plans it. */
function useTimeZone(): string {
  return useSyncExternalStore(
    never,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone || studioZone,
    () => studioZone,
  );
}

/** Shows the sortie that was made, or the list that has it already. */
function useOpenMade() {
  const navigate = useNavigate();
  return (token: string, isWaiting: boolean) =>
    isWaiting
      ? // Its own page is made by the server.
        navigate({ to: "/", search: {} })
      : navigate({ to: "/s/$token", params: { token }, search: {} });
}

/** The sortie someone is making on the start page. */
export function useNewSortie() {
  const t = useWords();
  const openMade = useOpenMade();
  const perform = useChange();
  const timezone = useTimeZone();

  const [draft, setDraft] = useAtom(sortieDraftAtom);
  const change = (patch: Partial<SortieDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
  };
  const [firstDays] = useState(() =>
    firstWindow(studioZone, {
      ...PAGE_POLICY,
      now: Date.now(),
    }),
  );
  const [isAttempted, setIsAttempted] = useState(false);
  const { isBusy: isSubmitting, settle } = useSettle();
  /** Said once someone has tried to send it. */
  const titleStatus = isAttempted &&
    !hasTitle(draft) && {
      status: { type: "error" as const, message: t("form.fieldRequired") },
    };

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setIsAttempted(true);
    const asked = readDraft(draft, firstDays, timezone);
    // The field says what is wrong with it.
    if (Result.isFailure(asked)) return;
    const shareToken = createShareToken();
    const exit = await settle(
      perform({ _tag: "createSortie", ...asked.success, shareToken }),
    );
    if (Exit.isFailure(exit)) return;
    setDraft(EMPTY_SORTIE);
    setIsAttempted(false);
    await openMade(shareToken, exit.value === "waiting");
  }

  return { draft, change, titleStatus, isSubmitting, submit };
}
