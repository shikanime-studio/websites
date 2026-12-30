import type { RefObject } from "react";
import { useEffect, useState } from "react";

/** Whether an element was not seen yet, is on the screen, or was left behind. */
export type OnScreen = "away" | "here" | "unseen";

export function useOnScreen(ref: RefObject<Element | null>): OnScreen {
  const [state, setState] = useState<OnScreen>("unseen");
  useEffect(() => {
    if (!ref.current) return;
    const observer = new IntersectionObserver((entries) => {
      const isHere = entries.at(-1)?.isIntersecting ?? false;
      setState((before) =>
        isHere ? "here" : before === "unseen" ? "unseen" : "away",
      );
    });
    observer.observe(ref.current);
    return () => {
      observer.disconnect();
    };
  }, [ref]);
  return state;
}
