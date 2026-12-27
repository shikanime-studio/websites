import type { AsyncResult } from "effect/reactivity/AsyncResult";
import type { Atom } from "effect/reactivity/Atom";
import { useToast } from "@astryxdesign/core/Toast";
import { useAtomValue } from "@effect/atom-react";
import { isFailure } from "effect/reactivity/AsyncResult";
import { useEffect } from "react";
import { useWords } from "../i18n/messages";

/** Reads a result atom, toasting once per failure. */
export function useCardResult<A, E>(
  atom: Atom<AsyncResult<readonly A[], E>>,
  message?: string,
): AsyncResult<readonly A[], E> {
  const result = useAtomValue(atom);
  const toast = useToast();
  const t = useWords();
  const body = message ?? t("loadFailed");
  useEffect(() => {
    if (isFailure(result)) {
      toast({ body, type: "error" });
    }
  }, [result, toast, body]);
  return result;
}
