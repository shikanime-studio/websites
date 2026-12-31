import type { Common } from "@shikanime-studio/foundation/failure";
import type { nameDraftAtom } from "../lib/draft";
import type { Saving } from "../lib/saving";
import { useAtom, useAtomRefresh } from "@effect/atom-react";
import { useFailure } from "@shikanime-studio/foundation/use-failure";
import { Effect, Exit } from "effect";
import { useState } from "react";
import { session as studio } from "../lib/auth-client";

interface SavedDraft {
  readonly draftAtom: typeof nameDraftAtom;
  /** What the account says. */
  readonly known: string;
}

/** Something of the profile that is typed, kept until it is saved. */
export function useSavedDraft({ draftAtom, known }: SavedDraft) {
  const failure = useFailure();
  const refreshSession = useAtomRefresh(studio.sessionAtom);
  const [draft, setDraft] = useAtom(draftAtom);
  // What was just saved, until it has been read back.
  const [sent, setSent] = useState<string | null>(null);
  const [saving, setSaving] = useState<Saving>({ _tag: "idle" });

  const keep = (value: string) => {
    setSent(value);
    setDraft(null);
    refreshSession();
    setSaving({ _tag: "saved" });
  };

  const save = async <E>(
    value: string,
    task: Effect.Effect<unknown, E | Common>,
    /** The words for each error that only this change has. */
    own: (error: E) => string,
  ) => {
    setSaving({ _tag: "saving" });
    const exit = await Effect.runPromiseExit(task);
    if (Exit.isSuccess(exit)) return keep(value);
    setSaving({ _tag: "failed", why: failure(exit.cause, own) });
  };

  return {
    current: sent ?? known,
    draft,
    forgetSaving: () => setSaving({ _tag: "idle" }),
    save,
    saving,
    setDraft,
  };
}
