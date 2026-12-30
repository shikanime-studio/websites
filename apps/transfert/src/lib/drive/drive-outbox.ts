import type { WriteError } from "@shikanime-studio/vfs";
import { Effect, Layer } from "effect";
import * as Atom from "effect/reactivity/Atom";
import { invalidate } from "effect/reactivity/Reactivity";
import { driveName, readDriveName, waitingOf } from "./drive-storage";
import { nearDrive } from "./near-drive";

/**
 * What is not in a drive yet, of all the drives that someone used here. It has
 * the shape of the outbox of an app, so it is shown and sent as one.
 */

/** What of one drive waits. */
export interface DriveWaiting {
  /** The project whose folder it goes to, or null for the own drive. */
  readonly project: string | null;
  /** The first of the files and folders. */
  readonly name: string;
  readonly count: number;
  /** Why the drive will not have them, or null while they can be sent. */
  readonly problem: WriteError | null;
}

/** What changes with every write to a drive. */
export const DriveContents = "drive";
/** What changes with what waits. */
export const DriveWaits = "drive-waiting";
const changed = invalidate([DriveContents, DriveWaits]);

/** By the name of the drive, until it is tried again. */
const problems = new Map<string, WriteError>();

const list = (owner: string) =>
  Effect.map(waitingOf(owner), (drives) =>
    drives.map(({ name, project, waiting }) => {
      const problem = problems.get(name) ?? null;
      return {
        id: name,
        refusal: problem?._tag ?? null,
        change: {
          ...{ project, problem, count: waiting.length },
          name: waiting[0]?.name ?? "",
        } satisfies DriveWaiting,
      };
    }),
  );

/** How often it is looked at what has arrived, while there is more to send. */
const Pause = "1 second";

const sendTo = Effect.fnUntraced(function* (
  owner: string,
  project: string | null,
) {
  const { send, waiting } = yield* nearDrive(owner, project);
  const count = Effect.map(
    Effect.orElseSucceed(waiting, () => []),
    (all) => all.length,
  );
  let left = yield* count;
  const showProgress = Effect.gen(function* () {
    yield* Effect.sleep(Pause);
    const now = yield* count;
    if (now !== left) yield* changed;
    left = now;
  });
  yield* Effect.raceFirst(send, Effect.forever(showProgress)).pipe(
    Effect.catch((error) =>
      Effect.sync(() => {
        // Without an answer, it is tried again later.
        if (error._tag === "Unavailable") return;
        problems.set(driveName(owner, project), error);
      }),
    ),
  );
});

const send = Effect.fnUntraced(function* (owner: string) {
  const drives = yield* waitingOf(owner);
  yield* Effect.forEach(
    drives.filter(({ name }) => !problems.has(name)),
    ({ project }) => sendTo(owner, project),
    { discard: true },
  );
  yield* changed;
});

/** For who tries again, or adds more. */
export const forgetProblem = (owner: string, project: string | null) =>
  Effect.sync(() => void problems.delete(driveName(owner, project)));

const runtime = Atom.runtime(Layer.empty);
const together = { concurrent: true };

export const driveOutbox = {
  waitingAtom: Atom.family((owner: string) =>
    runtime.atom(list(owner)).pipe(Atom.withReactivity([DriveWaits])),
  ),
  sendAtom: runtime.fn<string>()(send, together).pipe(Atom.keepAlive),
  againAtom: runtime
    .fn<{ owner: string; id: string }>()(
      ({ owner, id }) =>
        Effect.andThen(
          Effect.sync(() => void problems.delete(id)),
          send(owner),
        ),
      together,
    )
    .pipe(Atom.keepAlive),
  /** Gives up all that waits for one drive. */
  dropAtom: runtime.fn<string>()(
    Effect.fnUntraced(function* (id) {
      const drive = readDriveName(id);
      if (!drive) return;
      const { vfs, waiting } = yield* nearDrive(drive.owner, drive.project);
      const all = yield* Effect.orElseSucceed(waiting, () => []);
      // What was in a folder may be gone with it.
      for (const one of all)
        yield* Effect.ignore(vfs.remove(one.id), { log: true });
      problems.delete(id);
      yield* changed;
    }),
    together,
  ),
};
