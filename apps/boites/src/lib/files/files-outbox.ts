import type { WriteError } from "@shikanime-studio/vfs";
import { Effect, Layer } from "effect";
import * as Atom from "effect/reactivity/Atom";
import { invalidate } from "effect/reactivity/Reactivity";
import { waitingOf } from "./kept-here";
import { nearFiles } from "./near-files";

/**
 * What Boites does not have yet. It has the shape of the outbox of an app, with
 * one change for all of it, so it is shown and sent as one.
 */

export interface FilesWaiting {
  /** The first of the files and folders. */
  readonly name: string;
  readonly count: number;
  /** Why Boites will not have them, or null while they can be sent. */
  readonly problem: WriteError | null;
}

/** What changes with every write. */
export const FilesKey = "files";
/** What changes with what waits. */
export const WaitsKey = "files-waiting";
const changed = invalidate([FilesKey, WaitsKey]);

/** By whose it is, until it is tried again. */
const problems = new Map<string, WriteError>();

const list = (owner: string) =>
  Effect.map(waitingOf(owner), (waiting) => {
    const [first] = waiting;
    if (!first) return [];
    const problem = problems.get(owner) ?? null;
    const change: FilesWaiting = {
      name: first.name,
      count: waiting.length,
      problem,
    };
    return [{ id: owner, refusal: problem?._tag ?? null, change }];
  });

/** How often it is looked at what has arrived, while there is more to send. */
const Pause = "1 second";

const send = Effect.fnUntraced(function* (owner: string) {
  if (problems.has(owner)) return;
  const near = yield* nearFiles(owner);
  const count = Effect.map(
    Effect.orElseSucceed(near.waiting, () => []),
    (all) => all.length,
  );
  let left = yield* count;
  if (left === 0) return;
  const showProgress = Effect.gen(function* () {
    yield* Effect.sleep(Pause);
    const now = yield* count;
    if (now !== left) yield* changed;
    left = now;
  });
  yield* Effect.raceFirst(near.send, Effect.forever(showProgress)).pipe(
    Effect.catch((error) =>
      Effect.sync(() => {
        // Without an answer, it is tried again later.
        if (error._tag !== "Unavailable") problems.set(owner, error);
      }),
    ),
  );
  yield* changed;
});

/** For who tries again, or adds more. */
export const forgetProblem = (owner: string) =>
  Effect.sync(() => void problems.delete(owner));

const runtime = Atom.runtime(Layer.empty);
const together = { concurrent: true };

export const filesOutbox = {
  waitingAtom: Atom.family((owner: string) =>
    runtime.atom(list(owner)).pipe(Atom.withReactivity([WaitsKey])),
  ),
  sendAtom: runtime.fn<string>()(send, together).pipe(Atom.keepAlive),
  againAtom: runtime
    .fn<{ owner: string; id: string }>()(
      ({ owner }) => Effect.andThen(forgetProblem(owner), send(owner)),
      together,
    )
    .pipe(Atom.keepAlive),
  /** Gives up all that waits. */
  dropAtom: runtime.fn<string>()(
    Effect.fnUntraced(function* (owner) {
      const { vfs, waiting } = yield* nearFiles(owner);
      const all = yield* Effect.orElseSucceed(waiting, () => []);
      // What was in a folder may be gone with it.
      for (const one of all) yield* Effect.ignore(vfs.remove(one.id));
      yield* forgetProblem(owner);
      yield* changed;
    }),
    together,
  ),
};
