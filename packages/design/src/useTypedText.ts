import { useEffect, useEffectEvent, useState } from "react";

const PAUSE_MS = 250;

/**
 * The text of a field that is kept elsewhere, such as in the address. The
 * field never waits for it, which would break typing Japanese, and hands the
 * text over once typing pauses. A change that comes from there wins.
 */
export function useTypedText(kept: string, keep: (text: string) => void) {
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
    const timer = setTimeout(hand, PAUSE_MS);
    return () => clearTimeout(timer);
  }, [text, handed]);

  return [text, setText] as const;
}
