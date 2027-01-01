import { useEffect, useEffectEvent, useState } from "react";
import { usualTypingPause } from "./usual";

export interface TypedTextOptions {
  /** In milliseconds: `usualTypingPause` unless it is said. */
  readonly pause?: number;
}

/**
 * The text of a field that is kept elsewhere, such as in the address. The
 * field never waits for it, which would break typing Japanese, and hands the
 * text over once typing pauses. A change that comes from there wins.
 */
export function useTypedText(
  kept: string,
  keep: (text: string) => void,
  { pause = usualTypingPause }: TypedTextOptions = {},
) {
  const [text, setText] = useState(kept);
  const [handed, setHanded] = useState(kept);
  const [seen, setSeen] = useState(kept);
  if (kept !== seen) {
    setSeen(kept);
    if (kept !== handed) {
      setHanded(kept);
      setText(kept);
    }
  }

  const hand = useEffectEvent(() => {
    setHanded(text);
    keep(text);
  });
  useEffect(() => {
    if (text === handed) return;
    const timer = setTimeout(hand, pause);
    return () => clearTimeout(timer);
  }, [text, handed, pause]);

  return [text, setText] as const;
}
