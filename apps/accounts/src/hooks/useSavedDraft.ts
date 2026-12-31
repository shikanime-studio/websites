import type { Common } from "@shikanime-studio/foundation/failure";
import type { nameDraftAtom } from "../lib/draft";
import { useAtom, useAtomRefresh } from "@effect/atom-react";
import { useTask } from "@shikanime-studio/foundation/use-task";
import { Effect } from "effect";
import { useState } from "react";
import { session as studio } from "../lib/auth-client";

interface SavedDraft {
  readonly draftAtom: typeof nameDraftAtom;
  /** What the account says. */
  readonly known: string;
}

/** Something of the profile that is typed, kept until it is saved. */
export function useSavedDraft({ draftAtom, known }: SavedDraft) {
  const refreshSession = useAtomRefresh(studio.sessionAtom);
  const [draft, setDraft] = useAtom(draftAtom);
  // What was just saved, until it has been read back.
  const [sent, setSent] = useState<string | null>(null);
  const { forget, run, task } = useTask();

  const keep = (value: string) => {
    setSent(value);
    setDraft(null);
    refreshSession();
  };

  const save = <E>(
    value: string,
    change: Effect.Effect<unknown, E | Common>,
    /** The words for each error that only this change has. */
    own: (error: E) => string,
  ) =>
    run(
      Effect.tap(change, () => Effect.sync(() => keep(value))),
      own,
    );

  return {
    current: sent ?? known,
    draft,
    forgetSaving: forget,
    save,
    saving: task,
    setDraft,
  };
}
