import type { Subject } from "@shikanime-studio/sdk/subjects";
import type { SortieDraft } from "../lib/draft";
import { useLocale } from "@astryxdesign/core/i18n";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { subjectApps } from "@shikanime-studio/sdk/subjects";
import { useNavigate } from "@tanstack/react-router";
import { isFailure, isSuccess } from "effect/reactivity/AsyncResult";
import { useEffect } from "react";
import { useWords } from "../i18n/messages";
import { subjectAtom } from "../lib/atoms";
import { PAGE_POLICY } from "../lib/config";
import { sortieDraftAtom } from "../lib/draft";
import { wallTime } from "../lib/planner/zone";
import { draftFor, isOver } from "../lib/subject/subject";
import { useWhy } from "./useWhy";

/**
 * Fills in the new sortie from what an address says it is about, once: it then
 * leaves the address, so that a refresh keeps what was changed since.
 */
export function useSubjectFromAddress(subject: Subject) {
  const t = useWords();
  const why = useWhy();
  const toast = useToast();
  const navigate = useNavigate();
  const setDraft = useAtomSet(sortieDraftAtom);
  const result = useAtomValue(subjectAtom(subject, useLocale()));

  useEffect(() => {
    const isAnswered = isSuccess(result) || isFailure(result);
    if (!isAnswered) return;
    const card = isSuccess(result) ? result.value : null;
    const app = subjectApps[subject.app];
    const say = (body: string) => {
      toast({ body, type: "error" });
    };
    if (isFailure(result)) {
      say(why(result.cause));
    } else if (card === null) {
      say(t("subject.unknown", { app }));
    } else {
      const today = wallTime(
        Date.now(),
        card.timezone ?? PAGE_POLICY.studioZone,
      ).slice(0, 10);
      if (isOver(card, today)) say(t("subject.over", { title: card.title }));
      else {
        setDraft((draft: SortieDraft) => ({
          ...draft,
          ...draftFor(subject, card, today, PAGE_POLICY),
        }));
      }
    }
    void navigate({ to: "/", search: {}, replace: true });
    // Only the answer matters: the words and the router may change around it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);
}
