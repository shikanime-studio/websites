import type { RefObject } from "react";
import { useAtom } from "@effect/atom-react";
import { useIsShown } from "@shikanime-studio/design";
import { Duration } from "effect";
import { useEffect } from "react";
import { PAGE_POLICY } from "../../lib/config";
import { soughtAtom } from "../../lib/workspace/sought-atoms";

/** Bring this into view, and the focus to it, once it is searched for. */
export function useSought(
  ref: RefObject<HTMLElement | null>,
  tool: string | undefined,
  param?: string,
) {
  const [sought, seek] = useAtom(soughtAtom);
  const isShown = useIsShown();
  const isSought =
    isShown &&
    sought !== null &&
    sought.tool === tool &&
    sought.param === param;

  useEffect(() => {
    if (!isSought) return;
    // The search gives the focus back as it closes, so this comes after.
    const timer = setTimeout(() => {
      const wanted =
        param === undefined ? "button, input" : "[role=slider], input";
      ref.current?.scrollIntoView({ block: "nearest" });
      ref.current?.querySelector<HTMLElement>(wanted)?.focus();
      seek(null);
    }, Duration.toMillis(PAGE_POLICY.rest.search));
    return () => clearTimeout(timer);
  }, [isSought, param, ref, seek]);
}
