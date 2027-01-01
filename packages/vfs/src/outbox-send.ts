import type { Entry } from "./entry";
import type { ReadError, WriteError } from "./errors";
import type {
  Journal,
  OpenJournal,
  Waiting,
  WaitingFile,
  WaitingFolder,
} from "./outbox-journal";
import type { Vfs } from "./vfs";
import { Duration, Effect, Stream } from "effect";
import { isName } from "./entry";
import { NameTaken, NotFound } from "./errors";
import { freeName } from "./free-name";
import { JournalName } from "./outbox-journal";

type Place = typeof Vfs.Service;

/** The wanted name first, and then others like it. */
function* namesFor(name: string): Generator<string> {
  const taken = new Set<string>();
  for (;;) {
    const like = freeName(name, taken);
    // It may have no room for a number.
    const next = isName(like) ? like : freeName("file", taken);
    taken.add(next);
    yield next;
  }
}

interface Sending {
  readonly far: Place;
  readonly near: Place;
  /** What a folder of `far` holds now, never as it was last seen. */
  readonly listNow: Place["list"];
  readonly journal: OpenJournal;
  /** For how long bytes stay that no journal knows. */
  readonly leftoverAge: Duration.Input;
  /** Removes bytes that nobody needs any more. */
  readonly discard: (content: string) => Effect.Effect<void>;
}

/** Whether a file of the far place has the bytes of one that waits. */
const isSameFile = (
  { far, near }: Pick<Sending, "far" | "near">,
  id: string,
  content: string,
) =>
  Effect.gen(function* () {
    let offset = 0;
    let isSame = true;
    yield* far.read(id).pipe(
      Stream.takeWhile(() => isSame),
      Stream.runForEach((chunk) =>
        Effect.gen(function* () {
          const { length } = chunk;
          const own = near.read(content, { offset, length });
          const bytes = (yield* Stream.runCollect(own)).flatMap((part) => [
            ...part,
          ]);
          isSame &&=
            bytes.length === length &&
            bytes.every((byte, index) => byte === chunk[index]);
          offset += length;
        }),
      ),
    );
    return isSame;
  });

/**
 * The journal once `there` has arrived, and whether anyone still wants it. What
 * was written again in the meantime goes on waiting, with where it has got to.
 */
function withArrived(
  before: Journal,
  waiting: Waiting,
  there: Entry,
): readonly [boolean, Journal] {
  const now = before.waiting.find(({ id }) => id === waiting.id);
  if (!now) return [false, before];
  const isFile = waiting.kind === "file" && there.kind === "file";
  if (isFile && now.kind === "file" && now.content !== waiting.content) {
    const earlier = { id: there.id, revision: there.revision };
    const all = before.waiting.map((one) =>
      one === now ? { ...now, earlier } : one,
    );
    return [true, { ...before, waiting: all }];
  }
  const arrived = {
    ...{ id: waiting.id, there: there.id },
    ...(isFile && {
      revisions: { here: waiting.content, there: there.revision },
    }),
  };
  return [
    true,
    {
      ...before,
      waiting: before.waiting.filter((one) => one !== now),
      arrived: [...before.arrived, arrived],
    },
  ];
}

/** Writes down what has arrived. */
function arrivalsWith({ far, journal, discard }: Sending) {
  /** It is in the far place now, as `there`. */
  const arrive = Effect.fnUntraced(function* (
    waiting: Waiting,
    there: Entry,
    isOurs: boolean,
  ) {
    const isWanted = yield* journal.change((before) =>
      Effect.succeed(withArrived(before, waiting, there)),
    );
    // Someone removed it while it was on its way.
    if (!isWanted && isOurs) yield* Effect.ignore(far.remove(there.id));
    if (waiting.kind === "file") yield* discard(waiting.content);
  });

  /** Writes down what `make` made, also when nobody waits for it any more. */
  const make = <E>(waiting: Waiting, made: Effect.Effect<Entry, E>) =>
    Effect.uninterruptibleMask((restore) =>
      Effect.flatMap(restore(made), (there) => arrive(waiting, there, true)),
    );

  return { arrive, make };
}

type Tried = NonNullable<Waiting["tried"]>;

/** What waits, if an earlier try took it there and its answer was lost. */
const findArrived = Effect.fnUntraced(function* (
  sending: Sending,
  waiting: Waiting,
  { folder, name }: Tried,
) {
  const entries = yield* Effect.catchTag(
    sending.listNow(folder),
    "NotFound",
    () => Effect.succeed([]),
  );
  const other = entries.find((entry) => entry.name === name);
  if (waiting.kind === "folder") {
    return other?.kind === "folder" ? other : null;
  }
  if (other?.kind !== "file" || other.size !== waiting.size) return null;
  return (yield* isSameFile(sending, other.id, waiting.content)) ? other : null;
});

/** Makes what waits in the far place, under this name. */
const madeAs = (
  { far, near }: Sending,
  waiting: Waiting,
  { folder, name }: Tried,
): Effect.Effect<Entry, WriteError> =>
  waiting.kind === "folder"
    ? far.makeFolder(folder, name)
    : far.create({
        ...{ folder, name, size: waiting.size },
        bytes: near.read(waiting.content),
      });

/** The ways to send what is new, and what was written since it was sent. */
function sendsWith(sending: Sending) {
  const { far, near, journal } = sending;
  const { arrive, make } = arrivalsWith(sending);

  /** Under the first name that is free, unless it is there already. */
  const sendNew = Effect.fnUntraced(function* (
    waiting: Waiting,
    folder: string,
  ) {
    // Looked at first: a name before it may have become free since.
    const before =
      waiting.tried && (yield* findArrived(sending, waiting, waiting.tried));
    if (before) return yield* arrive(waiting, before, false);
    for (const name of namesFor(waiting.name)) {
      const tried = { folder, name };
      yield* journal.changeOne(waiting.id, (one) => ({ ...one, tried }));
      const isMade = yield* make(waiting, madeAs(sending, waiting, tried)).pipe(
        Effect.as(true),
        Effect.catchIf(
          (error) => error instanceof NameTaken,
          () => Effect.succeed(false),
        ),
      );
      if (isMade) return;
      const there = yield* findArrived(sending, waiting, tried);
      if (there) return yield* arrive(waiting, there, false);
    }
  });

  const sendFile = Effect.fnUntraced(function* (
    waiting: WaitingFile,
    folder: string,
  ) {
    const { size, content, earlier } = waiting;
    if (!earlier) return yield* sendNew(waiting, folder);
    const bytes = near.read(content);
    const { id, revision: over } = earlier;
    yield* make(waiting, far.replace(id, { size, bytes, over })).pipe(
      // Someone else changed or removed it there, so this is another file.
      Effect.catchIf(
        ({ _tag }) => _tag === "Changed" || _tag === "NotFound",
        () =>
          journal.changeOne(waiting.id, (one) => {
            if (one.kind === "folder") return one;
            const { earlier: _, ...rest } = one;
            return rest;
          }),
      ),
    );
  });

  return { sendNew, sendFile };
}

/** Whether the bytes are there. The browser may have emptied its storage. */
const isWhole = (near: Place, { content, size }: WaitingFile) =>
  near.stat(content).pipe(
    Effect.map((kept) => kept.kind === "file" && kept.size === size),
    Effect.catchTag("NotFound", () => Effect.succeed(false)),
  );

const drop = (journal: OpenJournal, waiting: WaitingFile) =>
  Effect.andThen(
    Effect.logError("The bytes of a file are gone"),
    journal.change((before) =>
      Effect.succeed([
        undefined,
        {
          ...before,
          // One that was written again has other bytes, and stays.
          waiting: before.waiting.filter(
            (one) => one.kind === "folder" || one.content !== waiting.content,
          ),
        },
      ] as const),
    ),
  );

/** Sends one that waits, or gives it up when its bytes are gone. */
function sendOneWith(sending: Sending) {
  const { far, near, journal } = sending;
  const { sendNew, sendFile } = sendsWith(sending);

  /** Its folder is gone, and it should not go with it. */
  const toTop = ({ id }: Waiting) =>
    journal.changeOne(id, (one) => ({ ...one, folder: far.root }));

  return Effect.fnUntraced(function* (
    waiting: WaitingFile | WaitingFolder,
    folder: string,
  ) {
    if (waiting.kind === "file" && !(yield* isWhole(near, waiting))) {
      return yield* drop(journal, waiting);
    }
    const sent =
      waiting.kind === "file"
        ? sendFile(waiting, folder)
        : sendNew(waiting, folder);
    yield* Effect.catchIf(
      sent,
      (error) => error instanceof NotFound && folder !== far.root,
      () =>
        // The bytes may be gone since, which the next look will tell.
        waiting.kind === "file"
          ? Effect.flatMap(isWhole(near, waiting), (isThere) =>
              isThere ? toTop(waiting) : Effect.void,
            )
          : toTop(waiting),
    );
  });
}

/** Removes bytes that no journal knows. */
const sweep = ({ near, journal, leftoverAge }: Sending) =>
  Effect.gen(function* () {
    const { waiting } = yield* journal.now;
    const known = new Set(
      waiting.flatMap((one) => (one.kind === "file" ? [one.content] : [])),
    );
    const oldest = Date.now() - Duration.toMillis(leftoverAge);
    for (const kept of yield* near.list(near.root)) {
      if (kept.kind === "folder" || kept.name === JournalName) continue;
      if (known.has(kept.id) || kept.modifiedAt > oldest) continue;
      yield* near.remove(kept.id);
    }
  });

/** Takes everything that waits to the far place, one after the other. */
export function makeSend(sending: Sending) {
  const { journal } = sending;
  const sendOne = sendOneWith(sending);

  return Effect.gen(function* () {
    yield* Effect.ignore(sweep(sending));
    for (;;) {
      const now = yield* journal.now;
      const [first] = now.waiting;
      if (!first) return;
      yield* sendOne(first, now.real(first.folder));
    }
  }) satisfies Effect.Effect<void, ReadError | WriteError>;
}
