import { useEffect, useState } from "react";

const Quiet = new Set(["Escape", "Tab", "Shift", "Control", "Alt", "Meta"]);

/**
 * Whether the last thing that happened was a key or a menu for one photo. Who
 * points at photos sees which one it is about, and everyone else has to be shown.
 */
export function useGoesByKeys(): boolean {
  const [goesByKeys, setGoesByKeys] = useState(false);
  useEffect(() => {
    const press = ({ key }: KeyboardEvent) => {
      if (!Quiet.has(key)) setGoesByKeys(true);
    };
    const point = () => setGoesByKeys(false);
    const ask = () => setGoesByKeys(true);
    window.addEventListener("keydown", press, true);
    window.addEventListener("pointerdown", point, true);
    window.addEventListener("contextmenu", ask, true);
    return () => {
      window.removeEventListener("keydown", press, true);
      window.removeEventListener("pointerdown", point, true);
      window.removeEventListener("contextmenu", ask, true);
    };
  }, []);
  return goesByKeys;
}
