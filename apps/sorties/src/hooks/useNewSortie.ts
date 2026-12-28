import type { SortieDraft } from "../lib/draft";
import type { DraftProblem } from "../lib/sortie/request";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtom } from "@effect/atom-react";
import { ChangeRefused } from "@shikanime-studio/app/outbox";
import { useNavigate } from "@tanstack/react-router";
import { Cause, Exit, Result } from "effect";
import { useState, useSyncExternalStore } from "react";
import { useWords } from "../i18n/messages";
import { EMPTY_SORTIE, sortieDraftAtom } from "../lib/draft";
import { useChange } from "../lib/outbox";
import { firstWindow } from "../lib/planner/planner";
import { faultyFields, readDraft } from "../lib/sortie/request";
import { createShareToken } from "../lib/sortie/sharing";

const STUDIO_ZONE = "Europe/Paris";
const never = () => () => {};

/** The timezone of the device: a sortie is mostly near who plans it. */
function useTimeZone(): string {
  return useSyncExternalStore(
    never,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone || STUDIO_ZONE,
    () => STUDIO_ZONE,
  );
}

/** The sortie someone is making, on the start page and on the full form. */
export function useNewSortie() {
  const t = useWords();
  const navigate = useNavigate();
  const toast = useToast();
  const perform = useChange();
  const timezone = useTimeZone();

  const [draft, setDraft] = useAtom(sortieDraftAtom);
  // Answers that come late, like an address, change the draft as it is then.
  const change = (patch: Partial<SortieDraft>) => {
    setDraft((current) => ({ ...current, ...patch }));
  };
  const [firstDays] = useState(() => firstWindow(STUDIO_ZONE, Date.now()));
  const days = draft.days ?? firstDays;
  const [isAttempted, setIsAttempted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const faults = faultyFields(draft);
  /** What to say of a field, once someone has tried to send the form. */
  const statusOf = (isFaulty: boolean, message: string) =>
    isAttempted && isFaulty
      ? { status: { type: "error" as const, message } }
      : {};
  const refuse = (body: string) => {
    toast({ body, type: "error" });
  };

  const explain = (problem: DraftProblem) => {
    switch (problem._tag) {
      case "Fields":
        return;
      case "NoPlace":
        refuse(t("form.pickPlace"));
        return;
      case "Guests":
        refuse(t("form.guestsInvalid", { list: problem.invalid.join(", ") }));
    }
  };

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setIsAttempted(true);
    const asked = readDraft(draft, days, timezone);
    if (Result.isFailure(asked)) {
      explain(asked.failure);
      return;
    }
    setIsSubmitting(true);
    const shareToken = createShareToken();
    const exit = await perform({
      _tag: "createSortie",
      ...asked.success,
      shareToken,
    });
    setIsSubmitting(false);
    if (Exit.isFailure(exit)) {
      const error = Cause.squash(exit.cause);
      refuse(
        (error instanceof ChangeRefused && error.reason) ||
          t("form.createFailed"),
      );
      return;
    }
    setDraft(EMPTY_SORTIE);
    setIsAttempted(false);
    if (exit.value === "waiting") {
      // Its own page is made by the server. The list has it already.
      await navigate({ to: "/", search: {} });
      return;
    }
    await navigate({
      to: "/s/$token",
      params: { token: shareToken },
      search: {},
    });
  }

  return { draft, change, days, faults, statusOf, isSubmitting, submit };
}
