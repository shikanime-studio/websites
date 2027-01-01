import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { PhotoEdits } from "./edits";
import type { Trail, Way } from "./trail";
import { family, keepAlive, make, writable } from "effect/reactivity/Atom";
import { systemStamp } from "./edits";
import { activeEditsAtom, lastSubjectAtom, shownUpToAtom } from "./edits-atoms";
import { canGo, follow, go, startTrail } from "./trail";

/** Undo and redo on the photo on screen, for as long as it is there. */
const trailAtom = keepAlive(
  make<{ readonly key: string; readonly trail: Trail } | null>(null),
);

export const beginTrail = (
  registry: AtomRegistry,
  key: string,
  edits: PhotoEdits,
): void => registry.set(trailAtom, { key, trail: startTrail(edits) });

/** Notes where the edits rest, as what undo goes back to. */
export const followTrail = (
  registry: AtomRegistry,
  key: string,
  edits: PhotoEdits,
): void =>
  registry.update(trailAtom, (last) =>
    last?.key === key ? { key, trail: follow(last.trail, edits) } : last,
  );

/** Where the edits are now, which may not have rested yet. */
const walkedAtom = make((get) => {
  const active = get(activeEditsAtom);
  const last = get(trailAtom);
  if (!active || last?.key !== active.key) return null;
  return { active, trail: follow(last.trail, active.edits) };
});

export const canGoAtom = family((way: Way) =>
  make((get) => {
    const walked = get(walkedAtom);
    return walked !== null && canGo(walked.trail, way);
  }),
);

/** Takes one step back or forth on the photo on screen. */
export const goAtom = writable(
  () => null,
  (ctx, way: Way) => {
    const walked = ctx.get(walkedAtom);
    const gone =
      walked && go(walked.trail, walked.active.edits, way, systemStamp);
    if (!gone) return;
    const { key } = walked.active;
    ctx.set(trailAtom, { key, trail: gone.trail });
    ctx.set(activeEditsAtom, { ...walked.active, edits: gone.edits });
    ctx.set(lastSubjectAtom, null);
    ctx.set(shownUpToAtom, null);
  },
);
