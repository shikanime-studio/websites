import type { Entry } from "./entry";
import type { ReadError, WriteError } from "./errors";
import type { Turn } from "./turns";
import type { Vfs } from "./vfs";
import { Effect, Schema, Stream } from "effect";
import { Unavailable } from "./errors";
import { contentsOf } from "./vfs";

/** What an outbox keeps: which files wait, and what became of the others. */

/**
 * Under which name it was last sent, written down before it is. Without it, an
 * upload whose answer was lost could not be told from someone else's file.
 */
const tried = Schema.optionalKey(
  Schema.Struct({ folder: Schema.String, name: Schema.String }),
);

const FileSchema = Schema.Struct({
  kind: Schema.Literal("file"),
  id: Schema.String,
  folder: Schema.String,
  name: Schema.String,
  size: Schema.Finite,
  modifiedAt: Schema.Finite,
  tried,
  /** What `near` calls the bytes. They are written once and never changed. */
  content: Schema.String,
  /** Where earlier contents of it have got to, when it was written since. */
  earlier: Schema.optionalKey(
    Schema.Struct({ id: Schema.String, revision: Schema.String }),
  ),
});
const FolderSchema = Schema.Struct({
  kind: Schema.Literal("folder"),
  id: Schema.String,
  folder: Schema.String,
  name: Schema.String,
  tried,
});
const ArrivedSchema = Schema.Struct({
  /** What it was called while it waited. */
  id: Schema.String,
  there: Schema.String,
  /** The same contents have one revision here, and another there. */
  revisions: Schema.optionalKey(
    Schema.Struct({ here: Schema.String, there: Schema.String }),
  ),
});
const JournalSchema = Schema.Struct({
  format: Schema.Literal(1),
  /** In the order that they were made, so a folder is before what it holds. */
  waiting: Schema.Array(Schema.Union([FileSchema, FolderSchema])),
  arrived: Schema.Array(ArrivedSchema),
});

export type WaitingFile = typeof FileSchema.Type;
export type WaitingFolder = typeof FolderSchema.Type;
export type Waiting = WaitingFile | WaitingFolder;
export type Journal = typeof JournalSchema.Type;

const JournalText = Schema.fromJsonString(JournalSchema);
export const JournalName = "journal.json";
const Empty: Journal = { format: 1, waiting: [], arrived: [] };

const Prefix = "waiting:";
/** Nobody can take it for an id of the far place. */
export const newId = (): string => `${Prefix}${crypto.randomUUID()}`;
export const isOwnId = (id: string): boolean => id.startsWith(Prefix);

export function entryOf(waiting: WaitingFile): Entry & { kind: "file" };
export function entryOf(waiting: WaitingFolder): Entry & { kind: "folder" };
export function entryOf(waiting: Waiting): Entry;
export function entryOf(waiting: Waiting): Entry {
  const { kind, id, name } = waiting;
  if (kind === "folder") return { kind, id, name };
  const { size, modifiedAt, content } = waiting;
  return { kind, id, name, size, modifiedAt, revision: content };
}

/** A journal, with the questions that are asked of it. */
export function look({ waiting, arrived }: Journal) {
  const byId = new Map(arrived.map((one) => [one.id, one]));
  const byThere = new Map(arrived.map((one) => [one.there, one]));
  const real = (id: string): string => byId.get(id)?.there ?? id;
  return {
    waiting,
    /** The id that the far place knows, once it is there. */
    real,
    hasArrived: (id: string): boolean => byId.has(id),
    find: (id: string) => waiting.find((one) => one.id === id),
    in: (folder: string) =>
      waiting.filter((one) => real(one.folder) === real(folder)),
    /** An entry of the far place, under the id that it has here. */
    shown: <A extends Entry>(entry: A): A => {
      const id = byThere.get(entry.id)?.id;
      return id === undefined ? entry : { ...entry, id };
    },
    /** The revision that the far place knows. */
    revision: (id: string, revision: string): string => {
      const revisions = byId.get(id)?.revisions;
      return revisions?.here === revision ? revisions.there : revision;
    },
  };
}
export type Look = ReturnType<typeof look>;

/** The journal of `near`, for one at a time. */
export function openJournal(near: typeof Vfs.Service, turn: Turn) {
  const read = Effect.gen(function* () {
    const entries = yield* near.list(near.root);
    const kept = entries.find(({ name }) => name === JournalName);
    if (!kept) return { id: null, journal: Empty };
    const chunks = yield* Stream.runCollect(near.read(kept.id));
    const text = yield* Effect.promise(() => new Blob(chunks).text());
    const journal = yield* Effect.mapError(
      Schema.decodeUnknownEffect(JournalText)(text),
      // Of a newer version, perhaps. Then it is not for this one to change.
      () => new Unavailable({ message: "The journal can't be read" }),
    );
    return { id: kept.id, journal };
  });

  const now = Effect.map(turn(read), ({ journal }) => look(journal));

  /**
   * Changes the journal in one step, and answers with what `run` says beside
   * it. The same journal, or a failure, leaves it as it was.
   */
  const change = <A, E = never>(
    run: (journal: Journal) => Effect.Effect<readonly [A, Journal], E>,
  ): Effect.Effect<A, E | WriteError> =>
    Effect.gen(function* () {
      const { id, journal } = yield* read;
      const [answer, next] = yield* run(journal);
      if (next === journal) return answer;
      const text = Schema.encodeSync(JournalText)(next);
      const contents = contentsOf(new Blob([text]));
      yield* id === null
        ? near.create({ folder: near.root, name: JournalName, ...contents })
        : near.replace(id, contents);
      return answer;
    }).pipe(Effect.uninterruptible, turn);

  return {
    now,
    /** For what is far away, which can be reached without a journal. */
    nowOrEmpty: Effect.orElseSucceed(now, () => look(Empty)),
    change,
    /** Changes one that waits, if it still does. */
    changeOne: (id: string, run: (waiting: Waiting) => Waiting) =>
      change((journal) =>
        Effect.succeed([
          undefined,
          {
            ...journal,
            waiting: journal.waiting.map((one) =>
              one.id === id ? run(one) : one,
            ),
          },
        ] as const),
      ),
  };
}
export type OpenJournal = ReturnType<typeof openJournal>;

/** Something that waits, and the folder that it goes to. */
export type WaitingEntry = Entry & { readonly folder: string };

/** What waits in `near`, for who does not need the far place. */
export const waitingIn = (
  near: typeof Vfs.Service,
  turn: Turn,
): Effect.Effect<readonly WaitingEntry[], ReadError> =>
  Effect.map(openJournal(near, turn).now, ({ waiting, real }) =>
    waiting.map((one) => ({ ...entryOf(one), folder: real(one.folder) })),
  );
