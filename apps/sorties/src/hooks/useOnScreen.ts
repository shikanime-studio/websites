import type { RefObject } from "react";
import { useAtom } from "@effect/atom-react";
import * as Machine from "@shikanime-studio/std/machine";
import { useEffect, useState } from "react";
import { next, OnScreen } from "../lib/on-screen";

const onScreenAtom = () =>
  Machine.make<OnScreen, boolean>({ initial: OnScreen.Unseen(), next });

/** Whether an element was seen, and still is. */
export function useOnScreen(ref: RefObject<Element | null>): OnScreen {
  const [ownAtom] = useState(onScreenAtom);
  const [state, tell] = useAtom(ownAtom);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver((entries) => {
      tell(entries.at(-1)?.isIntersecting ?? false);
    });
    observer.observe(ref.current);
    return () => {
      observer.disconnect();
    };
  }, [ref, tell]);
  return state;
}
