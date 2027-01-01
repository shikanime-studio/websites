import type { OpenPhoto } from "@shikanime-studio/images/worker";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { FileItem } from "./fs";
import * as Machine from "@shikanime-studio/std/machine";
import { Effect, Stream } from "effect";
import { family, make } from "effect/reactivity/Atom";
import { PAGE_POLICY } from "../config";
import { shownEditsAtom } from "../edits/edits-atoms";
import { neededPeopleAtom } from "../people/people-atoms";
import { next, Progress, ProgressEvent } from "./drawing";

const progressOf = () =>
  family((_item: FileItem) =>
    Machine.make<Progress, ProgressEvent>({
      initial: Progress.Rest({ frame: 0 }),
      next,
    }),
  );

/** A family forgets what nothing holds, so each atom is in one of its own. */
const progressAtoms = {
  /** All of the photo. */
  whole: progressOf(),
  /** What is in view of one that is zoomed in. */
  closeUp: progressOf(),
};
type Part = keyof typeof progressAtoms;

/** Tells when a wait gets long. It starts over with each frame. */
const isSlowAtom = family(
  (progressAtom: ReturnType<(typeof progressAtoms)[Part]>) => {
    const frameAtom = make((get) => {
      const progress = get(progressAtom);
      return progress._tag === "Drawing" ? progress.frame : null;
    });
    const waitAtom = make((get) => {
      const frame = get(frameAtom);
      if (frame === null) return Effect.void;
      return Effect.sleep(PAGE_POLICY.rest.drawing).pipe(
        Effect.andThen(
          Effect.sync(() =>
            get.registry.set(progressAtom, ProgressEvent.Waited({ frame })),
          ),
        ),
      );
    });
    return make((get) => {
      get(waitAtom);
      return get(progressAtom)._tag === "Slow";
    });
  },
);

/** Whether edits wait until it is known who is in the photo. */
const isFindingAtom = family((item: FileItem) =>
  make((get) => {
    const shown = get(shownEditsAtom);
    const needed = shown && neededPeopleAtom(item, shown.overlays);
    return needed ? get(needed).waiting : false;
  }),
);

/** Whether the photo on screen is about to change, however soon. */
export const isBeingDrawnAtom = family((item: FileItem) =>
  make(
    (get) =>
      Object.values(progressAtoms)
        .map((progressAtom) => get(progressAtom(item))._tag)
        .some((tag) => tag !== "Rest") || get(isFindingAtom(item)),
  ),
);

/** Whether the photo on screen is about to change, and takes its time. */
export const isStillDrawingAtom = family((item: FileItem) =>
  make((get) => {
    const isSlow = Object.values(progressAtoms).map((progressAtom) =>
      get(isSlowAtom(progressAtom(item))),
    );
    return isSlow.includes(true) || get(isFindingAtom(item));
  }),
);

/** The frames of a photo, while it is noted how far they are. */
export const followedBy =
  (
    registry: AtomRegistry,
    item: FileItem,
    part: Part,
    frames: OpenPhoto["frames"],
  ): OpenPhoto["frames"] =>
  (drawings) => {
    const progressAtom = progressAtoms[part](item);
    const tell = (event: ProgressEvent) =>
      Effect.sync(() => registry.set(progressAtom, event));
    return frames(
      Stream.tap(drawings, (drawing) => tell(ProgressEvent.Asked({ drawing }))),
      { onDrawn: (drawing) => tell(ProgressEvent.Drawn({ drawing })) },
    ).pipe(Stream.ensuring(tell(ProgressEvent.Left())));
  };
