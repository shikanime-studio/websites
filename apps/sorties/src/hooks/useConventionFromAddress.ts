import type { SortieDraft } from "../lib/draft";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useNavigate } from "@tanstack/react-router";
import { isFailure, isSuccess } from "effect/reactivity/AsyncResult";
import { useEffect } from "react";
import { useWords } from "../i18n/messages";
import { conventionAtom } from "../lib/atoms";
import { draftFor, isOver } from "../lib/convention/convention";
import { sortieDraftAtom } from "../lib/draft";
import { wallTime } from "../lib/planner/zone";
import { useWhy } from "./useWhy";

/**
 * Fills in the new sortie from the convention that an address names, once: it
 * then leaves the address, so that a refresh keeps what was changed since.
 */
export function useConventionFromAddress(slug: string) {
  const t = useWords();
  const why = useWhy();
  const toast = useToast();
  const navigate = useNavigate();
  const setDraft = useAtomSet(sortieDraftAtom);
  const result = useAtomValue(conventionAtom(slug));

  useEffect(() => {
    const isAnswered = isSuccess(result) || isFailure(result);
    if (!isAnswered) return;
    const convention = isSuccess(result) ? result.value : null;
    const say = (body: string) => {
      toast({ body, type: "error" });
    };
    if (isFailure(result)) {
      say(why(result.cause));
    } else if (convention === null) {
      say(t("convention.unknown"));
    } else {
      const today = wallTime(
        Date.now(),
        convention.timezone ?? "Europe/Paris",
      ).slice(0, 10);
      if (isOver(convention, today)) say(t("convention.over"));
      else {
        setDraft((draft: SortieDraft) => ({
          ...draft,
          ...draftFor(convention, today),
        }));
      }
    }
    void navigate({ to: "/", search: {}, replace: true });
    // Only the answer matters: the words and the router may change around it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);
}
