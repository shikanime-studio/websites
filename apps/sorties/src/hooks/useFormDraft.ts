import type { Writable } from "effect/reactivity/Atom";
import type { Kept } from "../lib/draft";
import { useAtom } from "@effect/atom-react";

/**
 * What a form of a sortie holds: what was typed, or else what is saved. It is
 * there again after another form, another page or a refresh, until it is saved
 * or cancelled.
 */
export function useFormDraft<A>(
  draft: Writable<Kept<A>, Kept<A>>,
  saved: NoInfer<A>,
) {
  const [kept, setKept] = useAtom(draft);
  return {
    value: kept ? kept.value : saved,
    isKept: kept !== null,
    change: (next: (value: A) => A) => {
      setKept((current) => ({ value: next(current ? current.value : saved) }));
    },
    forget: () => {
      setKept(null);
    },
  };
}
