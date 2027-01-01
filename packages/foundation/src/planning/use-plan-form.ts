import type { Planned } from "@shikanime-studio/sorties-sdk/plans";
import type { FormEvent } from "react";
import { useAtom } from "@effect/atom-react";
import { LongestTitle, SortieTitle } from "@shikanime-studio/sorties-sdk/plans";
import { Exit, Option, Schema } from "effect";
import { isFailure } from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { planAtom } from "./planning";

const readTitle = Schema.decodeUnknownOption(SortieTitle);

/** A sortie is mostly near who plans it. */
const ownTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

const cut = (title: string) => title.slice(0, LongestTitle);

/** The title of a new sortie, and how planning it goes. */
export function usePlanForm({
  title: first = "",
  about = null,
  onPlanned,
}: {
  readonly title?: string;
  readonly about?: string | null;
  readonly onPlanned: (sortie: Planned) => void;
}) {
  const [title, setTitle] = useState(() => cut(first));
  const [isAttempted, setIsAttempted] = useState(false);
  const [ownAtom] = useState(planAtom);
  const [planning, plan] = useAtom(ownAtom, { mode: "promiseExit" });
  const read = readTitle(title);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setIsAttempted(true);
    if (Option.isNone(read) || planning.waiting) return;
    const asked = { title: read.value, about, timezone: ownTimezone() };
    const exit = await plan(asked);
    if (Exit.isSuccess(exit)) onPlanned(exit.value);
  };
  return {
    title,
    setTitle: (next: string) => setTitle(cut(next)),
    needsTitle: isAttempted && Option.isNone(read),
    isPlanning: planning.waiting,
    failed: isFailure(planning) && !planning.waiting ? planning.cause : null,
    submit,
  };
}
