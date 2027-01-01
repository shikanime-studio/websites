import type { Cause } from "effect";
import type { ByteStore } from "../codec/store";
import type { CopyOptions } from "../usual";
import {
  Context,
  Effect,
  Exit,
  FiberHandle,
  Layer,
  Option,
  Schema,
  Scope,
  Semaphore,
} from "effect";
import { analyze, isEditable } from "../codec/analyze";
import { FileDataView } from "../codec/file-view";
import { writeExactly } from "../codec/store";
import {
  AlreadyOpen,
  CopyDamaged,
  EditRefused,
  messageOf,
  NotOpen,
  PhotoChanged,
  StorageFailed,
} from "../errors";
import { usualCopies } from "../usual";

/**
 * Working copies: every edit lands in a private copy of the photo, in the
 * origin private file system, and the photo itself changes only on `save`.
 *
 * A browser cannot patch a file the user picked: its writable stream works on a
 * temporary copy of the whole file. A sync access handle on a private file can,
 * so the working copy is what makes an edit cost only the bytes it changes.
 */

export type FieldValues = Readonly<Record<string, number | string>>;

export interface OpenedCopy {
  readonly session: string;
  /** `restored` carries edits from an earlier visit that were never saved. */
  readonly status: "fresh" | "restored";
  readonly fields: FieldValues;
}

const OriginSchema = Schema.Struct({
  name: Schema.String,
  size: Schema.Finite,
  lastModified: Schema.Finite,
});
type Origin = typeof OriginSchema.Type;

const MetaSchema = Schema.Struct({
  origin: OriginSchema,
  /**
   * The unsaved values. An interrupted visit is restored by replaying them on a
   * new copy, never by trusting bytes that may have been half moved.
   */
  edits: Schema.Record(
    Schema.String,
    Schema.Union([Schema.Finite, Schema.String]),
  ),
});
type Meta = typeof MetaSchema.Type;
const MetaJson = Schema.fromJsonString(MetaSchema);

/** What the DOM library leaves to the worker one: only workers have it. */
interface OpfsFile extends FileSystemFileHandle {
  readonly createSyncAccessHandle: () => Promise<ByteStore>;
}
const isOpfsFile = (handle: FileSystemFileHandle): handle is OpfsFile =>
  "createSyncAccessHandle" in handle;

interface Session {
  readonly id: string;
  readonly root: FileSystemDirectoryHandle;
  readonly scope: Scope.Closeable;
  readonly metaStore: ByteStore;
  readonly view: FileDataView;
  /** A save never interleaves with an edit. */
  readonly oneAtATime: Semaphore.Semaphore;
  readonly flushing: FiberHandle.FiberHandle<void>;
  readonly options: CopyOptions;
  meta: Meta;
  /** A write failed half way: the copy can no longer be saved. */
  isBroken: boolean;
}

/** The copies that are open, by their ids. */
type Sessions = Map<string, Session>;

const RootName = "working-copies";
const DataName = "data";
const MetaName = "meta.json";

const originOf = ({ name, size, lastModified }: File): Origin => ({
  name,
  size,
  lastModified,
});
const sameOrigin = Schema.toEquivalence(OriginSchema);

const hasEdits = (meta: Meta): boolean => Object.keys(meta.edits).length > 0;

/** Anything the disk refuses. */
const storage = <A>(run: () => Promise<A>) =>
  Effect.tryPromise({
    try: run,
    catch: (cause) => new StorageFailed({ message: messageOf(cause) }),
  });
const storageSync = <A>(run: () => A) =>
  Effect.try({
    try: run,
    catch: (cause) => new StorageFailed({ message: messageOf(cause) }),
  });

function writeMeta(store: ByteStore, meta: Meta): void {
  const text = Schema.encodeSync(MetaJson)(meta);
  const bytes = new TextEncoder().encode(text);
  writeExactly(store, bytes, 0);
  store.truncate(bytes.length);
}

function setMeta(session: Session, meta: Meta): void {
  writeMeta(session.metaStore, meta);
  session.meta = meta;
}

/** Nothing when there is nothing to restore from this copy. */
const readMeta = (directory: FileSystemDirectoryHandle) =>
  storage(async () => {
    const handle = await directory.getFileHandle(MetaName);
    return (await handle.getFile()).text();
  }).pipe(Effect.flatMap(Schema.decodeUnknownEffect(MetaJson)), Effect.option);

const copyInto = Effect.fnUntraced(function* (
  store: ByteStore,
  file: File,
  { chunk: size }: CopyOptions,
) {
  yield* storageSync(() => store.truncate(0));
  for (let at = 0; at < file.size; at += size) {
    const chunk = yield* storage(() => file.slice(at, at + size).arrayBuffer());
    yield* storageSync(() => writeExactly(store, new Uint8Array(chunk), at));
  }
});

function fieldsOf(view: FileDataView): FieldValues {
  const values: Record<string, number | string> = {};
  for (const id of view.analysis?.fields.keys() ?? []) {
    const value = isEditable(id) ? view.getField(id) : null;
    if (value !== null) values[id] = value;
  }
  return values;
}

/** Where copies live: the origin private file system of the browser. */
export class PrivateFiles extends Context.Service<
  PrivateFiles,
  {
    readonly root: Effect.Effect<FileSystemDirectoryHandle, StorageFailed>;
  }
>()("@shikanime-studio/images/worker/PrivateFiles") {
  static readonly layer = Layer.succeed(PrivateFiles, {
    root: storage(() => navigator.storage.getDirectory()),
  });
}

const removeCopy = (root: FileSystemDirectoryHandle, id: string) =>
  storage(() => root.removeEntry(id, { recursive: true }));

/** The names of all copies. */
const namesIn = (root: FileSystemDirectoryHandle) =>
  storage(async () => {
    const all: string[] = [];
    for await (const name of root.keys()) {
      all.push(name);
    }
    return all;
  });

/** Find the unsaved edits of this photo, and drop finished copies. */
const findUnsaved = Effect.fnUntraced(function* (
  sessions: Sessions,
  root: FileSystemDirectoryHandle,
  origin: Origin,
) {
  let found: { id: string; edits: FieldValues } | null = null;
  for (const id of yield* namesIn(root)) {
    if (sessions.has(id)) continue;
    const directory = yield* storage(() => root.getDirectoryHandle(id));
    const meta = Option.getOrNull(yield* readMeta(directory));
    if (meta && hasEdits(meta)) {
      if (sameOrigin(meta.origin, origin)) {
        found = { id, edits: meta.edits };
      }
      continue;
    }
    // Another tab may have it open, in which case the browser refuses.
    yield* Effect.ignore(removeCopy(root, id));
  }
  return found;
});

/** A file only this worker can touch, let go when the scope closes. */
const access = (directory: FileSystemDirectoryHandle, name: string) =>
  Effect.acquireRelease(
    storage(async () => {
      const handle = await directory.getFileHandle(name, {
        create: true,
      });
      if (!isOpfsFile(handle)) throw new Error("Not in a worker");
      return handle.createSyncAccessHandle();
    }),
    (store) => Effect.sync(() => store.close()),
  );

const start = Effect.fnUntraced(function* (
  root: FileSystemDirectoryHandle,
  id: string,
  meta: Meta,
  { file, mimeType }: Photo,
  options: CopyOptions,
) {
  const directory = yield* storage(() =>
    root.getDirectoryHandle(id, { create: true }),
  );
  const store = yield* access(directory, DataName);
  yield* copyInto(store, file, options);
  const metaStore = yield* access(directory, MetaName);
  const view = new FileDataView(store);
  yield* storageSync(() => {
    writeMeta(metaStore, meta);
    metaStore.flush();
    view.setAnalysis(analyze(view, mimeType));
    if (!view.analysis) return;
    for (const [field, value] of Object.entries(meta.edits)) {
      view.setField(field, value);
    }
  });
  // Also when the worker stops: this runs before the files are let go.
  yield* Effect.addFinalizer(() => Effect.sync(() => metaStore.flush()));
  const flushing = yield* FiberHandle.make<void>();
  const oneAtATime = yield* Semaphore.make(1);
  return { metaStore, view, flushing, oneAtATime };
});

/** Closes what was begun, and takes away a copy that nothing was kept in. */
const undoStart = (
  scope: Scope.Closeable,
  cause: Cause.Cause<unknown>,
  remove: Effect.Effect<void, StorageFailed>,
) =>
  Effect.ignore(
    Effect.andThen(Scope.close(scope, Exit.failCause(cause)), remove),
  );

interface Photo {
  readonly file: File;
  readonly mimeType: string | undefined;
}

/** Everyone who works on a copy, and where the copies are. */
interface Desk {
  readonly files: typeof PrivateFiles.Service;
  readonly scope: Scope.Scope;
  readonly sessions: Sessions;
  readonly options: CopyOptions;
}

const isOpen = (sessions: Sessions, origin: Origin) =>
  [...sessions.values()].some(({ meta }) => sameOrigin(meta.origin, origin));

const open = Effect.fnUntraced(function* (
  { files, scope, sessions, options }: Desk,
  file: File,
  mimeType: string | undefined,
): Effect.fn.Return<OpenedCopy, AlreadyOpen | StorageFailed> {
  const origin = originOf(file);
  if (isOpen(sessions, origin)) {
    return yield* new AlreadyOpen({ file: file.name });
  }
  const privateRoot = yield* files.root;
  const root = yield* storage(() =>
    privateRoot.getDirectoryHandle(RootName, { create: true }),
  );
  const unsaved = yield* findUnsaved(sessions, root, origin);
  const id = unsaved?.id ?? crypto.randomUUID();
  const meta = { origin, edits: unsaved?.edits ?? {} };

  const sessionScope = yield* Scope.fork(scope);
  const started = yield* start(
    root,
    id,
    meta,
    { file, mimeType },
    options,
  ).pipe(
    Scope.provide(sessionScope),
    Effect.onError((cause) =>
      undoStart(
        sessionScope,
        cause,
        unsaved ? Effect.void : removeCopy(root, id),
      ),
    ),
  );
  sessions.set(id, {
    ...{ id, root, meta, options, ...started },
    ...{ scope: sessionScope, isBroken: false },
  });
  return {
    session: id,
    status: unsaved ? "restored" : "fresh",
    fields: fieldsOf(started.view),
  };
});

/** The value of a field, in the copy and in what is kept of it. */
const writeField = (session: Session, id: string, value: number | string) => {
  const { view, meta } = session;
  return Effect.try({
    try: () => {
      // Recorded first, so a crash in the write does not lose the edit.
      setMeta(session, { ...meta, edits: { ...meta.edits, [id]: value } });
      return view.setField(id, value);
    },
    catch: () => new CopyDamaged(),
  }).pipe(
    Effect.tapError(() =>
      Effect.sync(() => {
        session.isBroken = true;
        setMeta(session, meta);
      }),
    ),
  );
};

/** Each edit starts the wait over. */
const flushSoon = ({ flushing, metaStore, options }: Session) =>
  FiberHandle.run(
    flushing,
    Effect.andThen(
      Effect.sleep(options.flushAfter),
      Effect.sync(() => metaStore.flush()),
    ),
  );

const edit = Effect.fnUntraced(function* (
  session: Session,
  id: string,
  value: number | string,
) {
  if (session.isBroken) return yield* new CopyDamaged();
  const { view, meta } = session;
  if (!view.analysis) {
    return yield* new EditRefused({ reason: "unsupportedFormat" });
  }
  if (!isEditable(id)) {
    return yield* new EditRefused({ reason: "unknownField" });
  }
  const plan = yield* writeField(session, id, value);
  if (plan._tag !== "ok" && plan._tag !== "relocated") {
    setMeta(session, meta);
    return yield* new EditRefused({ reason: plan._tag });
  }
  yield* flushSoon(session);
  return view.getField(id);
});

/** Writes the bytes that changed. Says how many there were. */
const writeChanges = Effect.fnUntraced(function* (
  view: FileDataView,
  writable: FileSystemWritableFileStream,
  { chunk }: CopyOptions,
) {
  let bytesWritten = 0;
  for (const { start: from, end } of view.dirty) {
    for (let at = from; at < end; at += chunk) {
      const data = view.getBytes(at, Math.min(chunk, end - at));
      yield* storage(() =>
        writable.write({ type: "write", position: at, data }),
      );
      bytesWritten += data.length;
    }
  }
  yield* storage(() => writable.truncate(view.byteLength));
  return bytesWritten;
});

/** Replaces the photo with all changes in it, or leaves it as it is. */
const replace = ({ view, options }: Session, target: FileSystemFileHandle) =>
  Effect.acquireUseRelease(
    storage(() => target.createWritable({ keepExistingData: true })),
    (writable) =>
      // Closing is what replaces the photo: it comes last, or not at all.
      Effect.tap(
        writeChanges(view, writable, options),
        storage(() => writable.close()),
      ),
    (writable, exit) =>
      Exit.isSuccess(exit)
        ? Effect.void
        : Effect.ignore(storage(() => writable.abort())),
  );

const save = Effect.fnUntraced(function* (
  session: Session,
  target: FileSystemFileHandle,
) {
  if (session.isBroken) return yield* new CopyDamaged();
  const { view, meta } = session;
  const current = yield* storage(() => target.getFile());
  if (!sameOrigin(originOf(current), meta.origin)) {
    return yield* new PhotoChanged();
  }
  if (view.dirty.length === 0) return { bytesWritten: 0 };
  const bytesWritten = yield* replace(session, target);
  view.clearDirty();
  const saved = yield* storage(() => target.getFile());
  yield* storageSync(() =>
    setMeta(session, { origin: originOf(saved), edits: {} }),
  );
  return { bytesWritten };
});

const close = Effect.fnUntraced(function* (
  sessions: Sessions,
  { id, root, scope, meta }: Session,
  discard: boolean,
) {
  sessions.delete(id);
  yield* Scope.close(scope, Exit.void);
  if (discard || !hasEdits(meta)) yield* removeCopy(root, id);
});

/** Runs something on an open copy, once nothing else does. */
const withSession = <A, E>(
  sessions: Sessions,
  id: string,
  run: (session: Session) => Effect.Effect<A, E>,
): Effect.Effect<A, E | NotOpen> =>
  Effect.suspend((): Effect.Effect<A, E | NotOpen> => {
    const session = sessions.get(id);
    if (!session) return Effect.fail(new NotOpen({ id }));
    return Semaphore.withPermit(session.oneAtATime, run(session));
  });

export class Workspace extends Context.Service<
  Workspace,
  {
    readonly open: (
      file: File,
      mimeType: string | undefined,
    ) => Effect.Effect<OpenedCopy, AlreadyOpen | StorageFailed>;
    readonly edit: (
      session: string,
      id: string,
      value: number | string,
    ) => Effect.Effect<
      number | string | null,
      CopyDamaged | EditRefused | NotOpen
    >;
    /** Copy the changed bytes to the photo. The caller may write to it. */
    readonly save: (
      session: string,
      target: FileSystemFileHandle,
    ) => Effect.Effect<
      { readonly bytesWritten: number },
      CopyDamaged | NotOpen | PhotoChanged | StorageFailed
    >;
    /** Unsaved edits are kept for the next `open`, unless `discard` is set. */
    readonly close: (
      session: string,
      discard: boolean,
    ) => Effect.Effect<void, NotOpen | StorageFailed>;
  }
>()("@shikanime-studio/images/worker/Workspace") {
  static readonly layerNoDeps = (options: CopyOptions = usualCopies) =>
    Layer.effect(
      Workspace,
      Effect.gen(function* () {
        const files = yield* PrivateFiles;
        const scope = yield* Effect.scope;
        const sessions: Sessions = new Map();
        // So that two opens of one photo cannot both miss its copy.
        const opening = yield* Semaphore.make(1);
        return Workspace.of({
          open: (file, mimeType) =>
            open({ files, scope, sessions, options }, file, mimeType).pipe(
              Semaphore.withPermit(opening),
              Effect.uninterruptible,
            ),
          edit: (id, field, value) =>
            withSession(sessions, id, (session) => edit(session, field, value)),
          save: (id, target) =>
            withSession(sessions, id, (session) =>
              Effect.uninterruptible(save(session, target)),
            ),
          close: (id, discard) =>
            withSession(sessions, id, (session) =>
              Effect.uninterruptible(close(sessions, session, discard)),
            ),
        });
      }),
    );

  static readonly layer = (options?: CopyOptions) =>
    Workspace.layerNoDeps(options).pipe(Layer.provide(PrivateFiles.layer));
}
