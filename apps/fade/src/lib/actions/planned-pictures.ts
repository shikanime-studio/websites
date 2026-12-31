import type { Planned } from "./run-action";
import { Effect, Semaphore } from "effect";
import { setIdleTTL } from "effect/reactivity/Atom";
import { getResult, mount } from "effect/reactivity/AtomRegistry";
import { drawnGraph } from "../edits/edit-graph";
import { openPhotoAtom } from "../photos/photo-atoms";
import { engineRuntime } from "../photos/photo-engine";

/** What photos look like before and after what is planned for them. */

/** Sharp on dense screens, in a row of them. */
const LongEdge = 480;

/** Each photo is a large file, and a phone has no memory for a row of them. */
const oneAtATime = Semaphore.makeUnsafe(1);

/** For who scrolls back. */
const Rest = "1 minute";

const drawBoth = (planned: Planned) =>
  engineRuntime
    .atom((get) =>
      Effect.gen(function* () {
        const opened = openPhotoAtom(planned.item);
        // It leaves the graphics card as soon as both are drawn.
        yield* mount(get.registry, opened);
        const { photo } = yield* getResult(get.registry, opened);
        const draw = (graph: Planned["before"]) =>
          photo
            .render({
              overlays: drawnGraph(graph),
              options: { longEdge: LongEdge },
            })
            .pipe(Effect.map(({ bitmap }) => bitmap));
        const before = yield* draw(planned.before);
        const isSame = planned.moves.length === 0;
        return { before, after: isSame ? before : yield* draw(planned.after) };
      }).pipe(
        Effect.scoped,
        oneAtATime.withPermits(1),
        Effect.tapError((error) =>
          Effect.logWarning("Could not draw a planned change:", error),
        ),
      ),
    )
    .pipe(setIdleTTL(Rest));

const pictures = new WeakMap<Planned, ReturnType<typeof drawBoth>>();

/** Drawn for as long as the plan is on show. */
export function plannedPictureAtom(planned: Planned) {
  const known = pictures.get(planned) ?? drawBoth(planned);
  pictures.set(planned, known);
  return known;
}
