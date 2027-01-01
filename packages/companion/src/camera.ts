import type { Talk } from "@shikanime-studio/mcp";
import type { Semaphore } from "effect";
import type { Camera } from "./cameras";
import type { CameraPolicy } from "./lib/policy";
import type { CameraState, ToCompanion, ToPage } from "./messages";
import { randomUUID } from "node:crypto";
import { platform } from "node:os";
import {
  DateTime,
  Effect,
  Equal,
  FileSystem,
  Option,
  Path,
  Queue,
  Ref,
  Schedule,
  Stream,
} from "effect";
import { ChildProcess, ChildProcessSpawner } from "effect/process";
import {
  camerasIn,
  chooseCamera,
  isPhoto,
  lastingName,
  savedIn,
  stateOf,
  waitFor,
} from "./cameras";
import { homeOf } from "./home";
import { findProgram } from "./programs";

/**
 * Hands the photos of a camera on a cable to a page, as they are taken. Each
 * stays in a folder of the companion until the page says that it has it. So
 * none is lost when a tab closes, and the next one gets those that are left.
 */

type Connection = Talk<ToCompanion, ToPage>;

interface CameraOptions {
  readonly camera: CameraPolicy;
  readonly turn: Semaphore.Semaphore;
}

interface Session {
  readonly program: string;
  /** Where photos wait, each run of the program in a folder of its own. */
  readonly home: string;
  readonly policy: CameraPolicy;
  readonly waiting: Queue.Queue<string>;
  readonly tell: (state: CameraState) => Effect.Effect<void, unknown>;
}

/** In English, whatever this computer speaks: its words are read. */
const speaking = { extendEnv: true, env: { LC_ALL: "C" } } as const;

/** Says how it is, and only when that is something else than before. */
const makeTell = Effect.fnUntraced(function* ({ send }: Connection) {
  const before = yield* Ref.make<CameraState | null>(null);
  return Effect.fnUntraced(function* (state: CameraState) {
    const last = yield* Ref.getAndSet(before, state);
    if (!Equal.equals(last, state)) yield* send({ _tag: "camera", state });
  });
});

const findCamera = Effect.fnUntraced(function* (program: string) {
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  const table = yield* spawner.string(
    ChildProcess.make(program, ["--auto-detect"], speaking),
  );
  return chooseCamera(camerasIn(table));
});

/**
 * A Mac gives every camera to a program of its own, which starts again by
 * itself. While it has the camera, nobody else gets it.
 */
const freeCamera = Effect.gen(function* () {
  if (platform() !== "darwin") return;
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
  yield* Effect.ignore(
    spawner.exitCode(
      ChildProcess.make("killall", ["-9", "ptpcamerad"], {
        ...{ stdout: "ignore", stderr: "ignore" },
      }),
    ),
  );
});

/** A file gets its name a moment after the program said so. */
const whenNamed = Effect.fnUntraced(function* (
  file: string,
  { look, named }: CameraPolicy,
) {
  const files = yield* FileSystem.FileSystem;
  return yield* files
    .stat(file)
    .pipe(Effect.retry(Schedule.spaced(look)), Effect.timeoutOption(named));
});

/** Puts each file in line that the program says it saved in this folder. */
const collect = Effect.fnUntraced(function* (
  said: Stream.Stream<string, unknown>,
  folder: string,
  { policy, tell, waiting }: Session,
  ready: CameraState,
) {
  const { join } = yield* Path.Path;
  yield* Stream.runForEach(
    said,
    Effect.fnUntraced(function* (line: string) {
      const name = savedIn(line);
      if (name === undefined) return;
      yield* tell(ready);
      const file = join(folder, name);
      const there = yield* whenNamed(file, policy);
      if (Option.isSome(there)) yield* Queue.offer(waiting, file);
    }),
  );
});

/** The photos in a folder, which is deleted when it has none. */
const photosIn = Effect.fnUntraced(function* (folder: string) {
  const files = yield* FileSystem.FileSystem;
  const { join } = yield* Path.Path;
  const inside = files.readDirectory(folder);
  // What is no folder has no photos in it either.
  const all = yield* Effect.orElseSucceed(inside, () => []);
  const photos = all.filter(isPhoto);
  if (photos.length === 0) yield* files.remove(folder, { recursive: true });
  return photos.toSorted().map((photo) => join(folder, photo));
});

/** Stays with one camera until it is gone, or someone else has it. */
const stayWith = Effect.fnUntraced(function* (
  camera: Camera,
  session: Session,
) {
  const { program, home, policy, tell } = session;
  const files = yield* FileSystem.FileSystem;
  const { join } = yield* Path.Path;
  const folder = join(home, randomUUID());
  yield* files.makeDirectory(folder, { mode: 0o700 });
  yield* Effect.addFinalizer(() => Effect.ignore(photosIn(folder)));
  yield* freeCamera;
  const child = yield* ChildProcess.make(program, waitFor(camera), {
    ...speaking,
    ...{ cwd: folder, stdin: "ignore", stderr: "ignore" },
  });
  const ready = stateOf(camera);
  const settled = yield* Ref.make("new");
  yield* Effect.sleep(policy.settled).pipe(
    Effect.andThen(Ref.set(settled, "settled")),
    Effect.andThen(tell(ready)),
    Effect.forkScoped,
  );
  const lines = child.stdout.pipe(Stream.decodeText(), Stream.splitLines);
  yield* collect(lines, folder, session, ready);
  // One that is pulled out is looked for, and one that refuses at once is taken.
  const isNew = (yield* Ref.get(settled)) === "new";
  yield* tell({ _tag: isNew ? "busy" : "searching" });
}, Effect.scoped);

/** Looks for a camera, again and again, and stays with the one that it finds. */
const watch = (session: Session) =>
  Effect.gen(function* () {
    const camera = yield* findCamera(session.program);
    const state = stateOf(camera);
    if (camera && state._tag === "ready") yield* stayWith(camera, session);
    else yield* session.tell(state);
  }).pipe(Effect.andThen(Effect.sleep(session.policy.round)), Effect.forever);

/** Photos of an earlier time that no page took. */
const leftOver = Effect.fnUntraced(function* (home: string) {
  const files = yield* FileSystem.FileSystem;
  const { join } = yield* Path.Path;
  const folders = yield* files.readDirectory(home);
  const left = yield* Effect.forEach(folders, (name) =>
    photosIn(join(home, name)),
  );
  return left.flat();
});

/** Sends one photo, and deletes the copy here once the page has it. */
const handOn = Effect.fnUntraced(function* (
  file: string,
  { send }: Connection,
  { part }: CameraPolicy,
  kept: Queue.Dequeue<string>,
) {
  const files = yield* FileSystem.FileSystem;
  const { basename } = yield* Path.Path;
  const id = randomUUID();
  const { mtime, size } = yield* files.stat(file);
  const now = yield* DateTime.nowAsDate;
  const name = lastingName(
    basename(file),
    Option.getOrElse(mtime, () => now),
  );
  yield* send({ _tag: "shot", id, name, size: Number(size) });
  yield* files
    .stream(file, { chunkSize: part })
    .pipe(Stream.runForEach((bytes) => send({ _tag: "part", bytes })));
  yield* Queue.take(kept).pipe(Effect.repeat({ until: (one) => one === id }));
  yield* files.remove(file);
});

const serve = Effect.fnUntraced(function* (
  connection: Connection,
  policy: CameraPolicy,
) {
  const tell = yield* makeTell(connection);
  const program = yield* findProgram(policy.program);
  if (program === null) {
    yield* tell({ _tag: "missing" });
    return yield* Effect.forever(connection.receive);
  }
  const home = yield* homeOf("photos");
  const waiting = yield* Queue.unbounded<string>();
  const kept = yield* Queue.unbounded<string>();
  yield* Queue.offerAll(waiting, yield* leftOver(home));
  const session = { program, home, policy, waiting, tell };
  const sending = Queue.take(waiting).pipe(
    Effect.flatMap((file) => handOn(file, connection, policy, kept)),
    Effect.forever,
  );
  const listening = connection.receive.pipe(
    Effect.flatMap((said) =>
      said._tag === "kept" ? Queue.offer(kept, said.id) : Effect.void,
    ),
    Effect.forever,
  );
  return yield* Effect.raceAllFirst([watch(session), sending, listening]);
});

/** Waits for photos until the page is gone. Another page has to wait for that. */
export const runCamera = Effect.fnUntraced(function* (
  connection: Connection,
  { camera, turn }: CameraOptions,
) {
  const served = serve(connection, camera);
  const first = yield* turn.withPermitsIfAvailable(1)(served);
  if (Option.isSome(first)) return;
  yield* connection.send({ _tag: "camera", state: { _tag: "busy" } });
  yield* turn.withPermit(served);
}, Effect.scoped);
