import type { Switching } from "../../lib/desks/stepping";
import { useAtom } from "@effect/atom-react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { make } from "effect/reactivity/Atom";
import { useEffect } from "react";
import { copyInSight } from "../../lib/desks/desk-copies";
import { stepOn } from "../../lib/desks/stepping";
import { isOverNothing } from "../../lib/shortcuts/among-photos";
import { shortcuts } from "../../lib/shortcuts/shortcuts";
import { useDesks } from "./useDesks";

const switchingAtom = make<Switching | null>(null);

/**
 * Steps to the workspace used before with one press, and on with each other
 * while the first key is held. To let go takes it.
 */
export function useDeskSwitch() {
  const { lastUsed, current, go } = useDesks();
  const [switching, turn] = useAtom(switchingAtom);

  useHotkey(
    shortcuts.nextLayout,
    (event) => {
      // Held down, it would run through them.
      if (event.repeat) return;
      if (!switching) copyInSight();
      const ids = lastUsed.map(({ desk }) => desk.id);
      turn(stepOn(switching ?? { ids, at: 0 }));
    },
    { enabled: isOverNothing },
  );

  const wanted = switching?.ids[switching.at];
  const take = () => {
    turn(null);
    const taken = lastUsed.find(({ desk }) => desk.id === wanted);
    if (taken && taken.desk.id !== current?.id) go(taken.desk);
  };
  useRelease(switching !== null, take, () => turn(null));

  const shown = switching?.ids.flatMap((id) =>
    lastUsed.filter(({ desk }) => desk.id === id),
  );
  return { shown, wanted };
}

const isHolding = (event: KeyboardEvent): boolean =>
  event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;

/** Waits for the keys to be let go, or for a change of mind. */
function useRelease(isOn: boolean, take: () => void, stop: () => void) {
  useEffect(() => {
    if (!isOn) return;
    const release = (event: KeyboardEvent) => {
      if (isHolding(event)) return;
      // Alt alone opens the menu of some browsers.
      event.preventDefault();
      take();
    };
    const giveUp = (event: KeyboardEvent) => {
      if (event.key === "Escape") stop();
    };
    window.addEventListener("keyup", release);
    window.addEventListener("keydown", giveUp);
    // Another window got the keys, and with them the release.
    window.addEventListener("blur", stop);
    return () => {
      window.removeEventListener("keyup", release);
      window.removeEventListener("keydown", giveUp);
      window.removeEventListener("blur", stop);
    };
  });
}
