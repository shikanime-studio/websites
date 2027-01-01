import type { Part } from "@shikanime-studio/design/tiles/grid";
import type { Switching } from "../../lib/workspace/layout-switch";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { keepAlive, make } from "effect/reactivity/Atom";
import { useEffect } from "react";
import { useWords } from "../../i18n/messages";
import { isOverNothing } from "../../lib/shortcuts/among-photos";
import { shortcuts } from "../../lib/shortcuts/shortcuts";
import { savedLayoutsAtom } from "../../lib/workspace/layout-atoms";
import { lastUsedFirst, stepOn } from "../../lib/workspace/layout-switch";
import { usePanels } from "./usePanels";

/** One to step to. */
export interface NamedLayout {
  readonly id: string;
  readonly name: string;
  readonly grid: Part;
}

/** How the panels were left that no layout has the name of. */
const Unnamed = "unnamed";

const switchingAtom = make<Switching | null>(null);
/** The ids of those that were used, the last one first. */
const beforeAtom = keepAlive(make<readonly string[]>([]));
const unnamedAtom = keepAlive(make<Part | null>(null));

/** All layouts, and which is used now. */
function useLayouts() {
  const t = useWords();
  const { place, grid, hasRoomFor } = usePanels();
  const layouts = useAtomValue(savedLayoutsAtom)[place];
  const left = useAtomValue(unnamedAtom);
  const named = layouts
    ? [
        { id: "own", name: t("layout.own"), ...layouts.own },
        ...layouts.ready
          .filter(({ startsIn }) => hasRoomFor(startsIn))
          .map((one) => ({ ...one, name: t(one.title) })),
        ...layouts.saved.map((one) => ({ ...one, id: `saved:${one.name}` })),
      ]
    : [];
  const used = named.find(({ isUsed }) => isUsed)?.id ?? Unnamed;
  // Nobody loses how they moved the panels by looking at another layout.
  const unnamed = used === Unnamed ? grid : left;
  const all: readonly NamedLayout[] = [
    ...named,
    ...(unnamed
      ? [{ id: Unnamed, name: t("layout.unnamed"), grid: unnamed }]
      : []),
  ];
  return { all, used };
}

/**
 * Steps to the layout used before with one press, and on with each other while
 * the first key is held. To let go takes it.
 */
export function useLayoutSwitch() {
  const { all, used } = useLayouts();
  const { place, grid, change } = usePanels();
  const [switching, turn] = useAtom(switchingAtom);
  const [before, remember] = useAtom(beforeAtom);
  const [, leave] = useAtom(unnamedAtom);

  useHotkey(
    shortcuts.nextLayout,
    (event) => {
      // Held down, it would run through them.
      if (event.repeat) return;
      const ids = all.map(({ id }) => id);
      const start = { ids: lastUsedFirst(ids, used, before), at: 0 };
      turn(stepOn(switching ?? start));
    },
    { enabled: isOverNothing },
  );

  const wanted = switching?.ids[switching.at];
  const take = () => {
    turn(null);
    const layout = all.find(({ id }) => id === wanted);
    if (!layout || layout.id === used) return;
    if (used === Unnamed) leave(grid);
    remember([layout.id, used, ...before]);
    change({ _tag: "arrange", place, grid: layout.grid });
  };
  useRelease(switching !== null, take, () => turn(null));

  const shown = switching?.ids.flatMap((id) =>
    all.filter((layout) => layout.id === id),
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
