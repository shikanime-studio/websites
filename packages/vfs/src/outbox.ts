import type { Entry, FileEntry, FolderEntry } from "./entry";
import type { ReadError, WriteError } from "./errors";
import type {
  Journal,
  Waiting,
  WaitingEntry,
  WaitingFile,
  WaitingFolder,
} from "./outbox-journal";
import type { Turn } from "./turns";
import type { Contents, NewContents, NewFile, Part } from "./vfs";
import { Effect, Schema, Stream } from "effect";
import { Cut, marked } from "./cut";
import {
  Changed,
  NameTaken,
  NotFound,
  ReadErrors,
  Unavailable,
} from "./errors";
import { freeName } from "./free-name";
import {
  entryOf,
  isOwnId,
  look,
  newId,
  openJournal,
  waitingIn,
} from "./outbox-journal";
import { makeSend } from "./outbox-send";
import { pageTurn } from "./turns";
import { Vfs } from "./vfs";

type Place = typeof Vfs.Service;

const isReadError = Schema.is(Schema.Union(ReadErrors));
const asReadError = (error: WriteError): ReadError =>
  isReadError(error) ? error : new Unavailable({ message: error._tag });
const isUnavailable = (error: unknown): error is Unavailable =>
  error instanceof Unavailable;

/** How often a folder is listed again when files arrive in the meantime. */
const Attempts = 5;

export interface OutboxOptions {
  /** Shared by all that use `near`, such as the other pages of the site. */
  readonly journalTurn?: Turn;
  /** Shared likewise, so that nothing is sent twice. It can take long. */
  readonly sendTurn?: Turn;
  /** For a `far` that may list from memory: how to hear it from the place. */
  readonly listNow?: Place["list"];
}

export interface Outbox {
  readonly vfs: Place;
  /** Takes what waits to the far place. A failure leaves it for the next time. */
  readonly send: Effect.Effect<void, WriteError>;
  /** The files and folders that the far place does not have yet. */
  readonly waiting: Effect.Effect<readonly WaitingEntry[], ReadError>;
  /**
   * The id that the far place knows a thing by, for what asks it without this
   * outbox, such as an address. One that waits keeps the id it has.
   */
  readonly real: Effect.Effect<(id: string) => string>;
}

/**
 * A place that is far away, where new files are first kept in one that is near.
 * They are there at once, also without a network, and `send` takes them to the
 * far place in the order that they were made.
 *
 * - Nothing leaves `near` before the far place has it.
 * - Nothing in the far place is written over. A name that was taken by then gets
 *   a number, and a file whose folder is gone goes to the top.
 * - A change to what the far place has, or its removal, does not wait: it could
 *   undo what someone else did since.
 * - An id stays the same once the file has arrived.
 */
export function makeOutbox(
  far: Place,
  near: Place,
  {
    journalTurn = pageTurn(),
    sendTurn = pageTurn(),
    listNow = far.list,
  }: OutboxOptions = {},
): Outbox {
  const journal = openJournal(near, journalTurn);
  /** Bytes that were given out, which can't be read once they are removed. */
  const lent = new Set<string>();
  const lend = (content: string) => Effect.sync(() => void lent.add(content));
  const discard = (content: string) =>
    Effect.suspend(() =>
      lent.has(content) ? Effect.void : Effect.ignore(near.remove(content)),
    );

  const list = (
    folder: string,
    attempts = Attempts,
  ): Effect.Effect<readonly Entry[], ReadError> =>
    Effect.gen(function* () {
      const before = yield* journal.nowOrEmpty;
      const own = before.find(folder);
      if (own?.kind === "folder") return before.in(folder).map(entryOf);
      if (own) return yield* new NotFound({ id: folder });
      const found = yield* far.list(before.real(folder));
      const after = yield* journal.nowOrEmpty;
      const entries: Entry[] = found.map(after.shown);
      const ids = new Set(entries.map(({ id }) => id));
      const hasMissed = before
        .in(folder)
        .some(({ id }) => after.hasArrived(id) && !ids.has(id));
      if (hasMissed && attempts > 0) return yield* list(folder, attempts - 1);
      const taken = new Set(entries.map(({ name }) => name));
      for (const waiting of after.in(folder)) {
        // When someone else took it, it will be called like this.
        const name = freeName(waiting.name, taken);
        taken.add(name);
        entries.push({ ...entryOf(waiting), name });
      }
      return entries;
    });

  const stat = Effect.fnUntraced(function* (id: string) {
    const now = yield* journal.nowOrEmpty;
    const waiting = now.find(id);
    if (!waiting) return now.shown(yield* far.stat(now.real(id)));
    // It may show under another name than it was given.
    const siblings = yield* Effect.orElseSucceed(
      list(waiting.folder),
      () => [],
    );
    return siblings.find((entry) => entry.id === id) ?? entryOf(waiting);
  });

  /** Asks `here` for a file that waits, and `there` for any other. */
  const from = <A>(
    id: string,
    here: (waiting: WaitingFile) => Effect.Effect<A, ReadError>,
    there: (id: string) => Effect.Effect<A, ReadError>,
  ) =>
    Effect.gen(function* () {
      const now = yield* journal.nowOrEmpty;
      const waiting = now.find(id);
      if (!waiting) return yield* there(now.real(id));
      if (waiting.kind === "folder") return yield* new NotFound({ id });
      return yield* Effect.andThen(lend(waiting.content), here(waiting));
    }).pipe(
      // It arrived, or was written again, since the journal was read.
      Effect.retry({ times: 1, while: ({ _tag }) => _tag === "NotFound" }),
    );

  const file = (id: string) =>
    from(
      id,
      Effect.fnUntraced(function* ({ content, modifiedAt: lastModified }) {
        const held = yield* near.file(content);
        const { name } = yield* stat(id);
        return new File([held], name, { lastModified });
      }),
      far.file,
    );
  const read = (id: string, part?: Part) =>
    Stream.unwrap(
      from(
        id,
        ({ content }) =>
          Effect.as(near.stat(content), near.read(content, part)),
        (there) => Effect.succeed(far.read(there, part)),
      ),
    );

  const checkFree = Effect.fnUntraced(function* (
    now: Journal,
    folder: string,
    name: string,
  ) {
    const { real, find, in: inside } = look(now);
    // One that waited, and was removed.
    if (isOwnId(real(folder)) && find(folder)?.kind !== "folder") {
      return yield* new NotFound({ id: folder });
    }
    if (inside(folder).some((one) => one.name === name)) {
      return yield* new NameTaken({ name });
    }
  });
  const add = <A extends Waiting>(waiting: A) =>
    journal.change((now) =>
      Effect.as(checkFree(now, waiting.folder, waiting.name), [
        waiting,
        { ...now, waiting: [...now.waiting, waiting] },
      ] as const),
    );

  /** As far as can be told now. Without a network, `send` sorts it out. */
  const checkListed = (folder: string, name: string) =>
    Effect.flatMap(
      Effect.catchIf(list(folder), isUnavailable, () => Effect.succeed([])),
      (entries) =>
        entries.some((entry) => entry.name === name)
          ? Effect.fail(new NameTaken({ name }))
          : Effect.void,
    );

  /** Keeps bytes nearby, under a name that says nothing. */
  const keep = <E>(contents: Contents<E>) =>
    near.create({
      ...{ folder: near.root, name: crypto.randomUUID() },
      ...marked(contents),
    });

  const create = <E>(
    given: NewFile<E>,
  ): Effect.Effect<FileEntry, E | WriteError> =>
    Effect.gen(function* () {
      const { folder, name, size } = given;
      yield* checkListed(folder, name);
      const nearby = Effect.gen(function* () {
        const { id: content } = yield* keep(given);
        const waiting: WaitingFile = {
          ...{ kind: "file", id: newId(), folder, name, size, content },
          modifiedAt: Date.now(),
        };
        const added = Effect.onError(add(waiting), () => discard(content));
        return entryOf(yield* added);
      });
      /** For when there is no room nearby, or nothing can be kept at all. */
      const direct = Effect.fnUntraced(function* (error: WriteError) {
        const { real, shown } = yield* journal.nowOrEmpty;
        if (isOwnId(real(folder))) return yield* Effect.fail(error);
        return shown(yield* far.create({ ...given, folder: real(folder) }));
      });
      return yield* Effect.catch(
        nearby,
        (error): Effect.Effect<FileEntry, E | WriteError> => {
          if (error instanceof Cut) return Effect.fail(error.cause);
          const { _tag } = error;
          return _tag === "NameTaken" || _tag === "NotFound"
            ? Effect.fail(error)
            : direct(error);
        },
      );
    });

  const makeFolder = Effect.fnUntraced(function* (
    folder: string,
    name: string,
  ) {
    yield* checkListed(folder, name);
    const later = Effect.suspend(() =>
      Effect.map(
        add<WaitingFolder>({ kind: "folder", id: newId(), folder, name }),
        (waiting) => entryOf(waiting),
      ),
    );
    const { real, shown } = yield* journal.nowOrEmpty;
    if (isOwnId(real(folder))) return yield* later;
    return yield* far.makeFolder(real(folder), name).pipe(
      Effect.map((made): FolderEntry => shown(made)),
      Effect.catchIf(isUnavailable, () => later),
    );
  });

  const replace = <E>(
    id: string,
    given: NewContents<E>,
  ): Effect.Effect<FileEntry, E | WriteError> => {
    const { over } = given;
    const there = Effect.gen(function* () {
      const { real, shown, revision } = yield* journal.nowOrEmpty;
      const contents = {
        ...given,
        ...(over !== undefined && { over: revision(id, over) }),
      };
      return shown(yield* far.replace(real(id), contents));
    });
    /** Nothing when it has arrived in the meantime. */
    const here = Effect.gen(function* () {
      const { id: content } = yield* keep(given);
      const written = yield* journal
        .change((now) => {
          const waiting = now.waiting.find((one) => one.id === id);
          if (waiting?.kind !== "file") {
            return Effect.succeed([null, now] as const);
          }
          if (over !== undefined && over !== waiting.content) {
            return Effect.fail(new Changed({ id }));
          }
          const { size } = given;
          const next = { ...waiting, content, size, modifiedAt: Date.now() };
          const all = now.waiting.map((one) => (one === waiting ? next : one));
          return Effect.succeed([
            { before: waiting.content, entry: entryOf(next) },
            { ...now, waiting: all },
          ] as const);
        })
        .pipe(Effect.onError(() => discard(content)));
      yield* discard(written ? written.before : content);
      return written?.entry ?? null;
    }).pipe(
      Effect.mapError((error) => (error instanceof Cut ? error.cause : error)),
    );
    return Effect.gen(function* () {
      const waiting = (yield* journal.nowOrEmpty).find(id);
      if (waiting?.kind === "folder") return yield* new NotFound({ id });
      return (waiting && (yield* here)) ?? (yield* there);
    });
  };

  /** A folder of the far place, and all folders in it. */
  const foldersIn = (id: string): Effect.Effect<readonly string[], ReadError> =>
    Effect.gen(function* () {
      // A file holds nothing.
      const entries = yield* Effect.catchTag(far.list(id), "NotFound", () =>
        Effect.succeed([]),
      );
      const inside = yield* Effect.forEach(
        entries.filter(({ kind }) => kind === "folder"),
        (folder) => foldersIn(folder.id),
      );
      return [id, ...inside.flat()];
    });

  const remove = Effect.fnUntraced(function* (id: string) {
    const now = yield* journal.nowOrEmpty;
    const own = now.find(id);
    const gone = new Set([id]);
    if (own?.kind === "file" && own.earlier) {
      yield* Effect.catchTag(
        far.remove(own.earlier.id),
        "NotFound",
        () => Effect.void,
      );
    }
    if (!own) {
      const real = now.real(id);
      const folders = now.waiting.length > 0 ? yield* foldersIn(real) : [];
      for (const folder of folders) gone.add(folder);
      yield* far.remove(real);
      if (now.waiting.length === 0) return;
    }
    const dropped = yield* journal
      .change((now) => {
        const { real } = look(now);
        const drops = new Set<Waiting>();
        // A folder comes before what is in it.
        for (const one of now.waiting) {
          if (!gone.has(one.id) && !gone.has(real(one.folder))) continue;
          gone.add(one.id);
          drops.add(one);
        }
        const waiting = now.waiting.filter((one) => !drops.has(one));
        return Effect.succeed([
          [...drops],
          drops.size > 0 ? { ...now, waiting } : now,
        ] as const);
      })
      .pipe(Effect.mapError(asReadError));
    for (const one of dropped) {
      if (one.kind === "file") yield* discard(one.content);
    }
  });

  return {
    vfs: Vfs.from({
      // A file that waits can't know what is written far away.
      abilities: { ...far.abilities, isGuarded: false },
      root: far.root,
      ...{ list, stat, file, read, create, makeFolder, replace, remove },
    }),
    send: sendTurn(makeSend({ far, near, listNow, journal, discard })),
    waiting: waitingIn(near, journalTurn),
    real: Effect.map(journal.nowOrEmpty, ({ real }) => real),
  };
}
