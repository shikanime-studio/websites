import type { Plan } from "../codec/mutate";
import type { ByteStore } from "../codec/store";
import { analyze, isEditable } from "../codec/analyze";
import { FileDataView } from "../codec/file-view";
import { writeExactly } from "../codec/store";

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

export type EditResult =
  | { readonly ok: true; readonly value: number | string | null }
  | { readonly ok: false; readonly reason: string };

export type SaveResult =
  | { readonly ok: true; readonly bytesWritten: number }
  /** The photo changed since it was opened; it was left alone. */
  | { readonly ok: false; readonly reason: "conflict" };

interface Origin {
  name: string;
  size: number;
  lastModified: number;
}

interface Meta {
  origin: Origin;
  /**
   * The unsaved values. An interrupted visit is restored by replaying them on a
   * new copy, never by trusting bytes that may have been half moved.
   */
  edits: FieldValues;
}

/** The parts of the API the DOM library leaves to the worker one. */
type OpfsFile = FileSystemFileHandle & {
  createSyncAccessHandle: () => Promise<ByteStore>;
};
type OpfsDirectory = FileSystemDirectoryHandle & {
  keys: () => AsyncIterable<string>;
};

interface Session {
  root: FileSystemDirectoryHandle;
  store: ByteStore;
  metaStore: ByteStore;
  view: FileDataView;
  meta: Meta;
  flushTimer: ReturnType<typeof setTimeout> | undefined;
  /** A write failed half way: the copy can no longer be saved. */
  broken: boolean;
  /** Tail of the session's queue: a save never interleaves with an edit. */
  queue: Promise<unknown>;
}

export interface Workspace {
  open: (file: File, mimeType: string | undefined) => Promise<OpenedCopy>;
  edit: (
    session: string,
    id: string,
    value: number | string,
  ) => Promise<EditResult>;
  /** Copy the changed bytes to the photo. The caller holds write permission. */
  save: (session: string, target: FileSystemFileHandle) => Promise<SaveResult>;
  /** Unsaved edits are kept for the next `open`, unless `discard` is set. */
  close: (session: string, discard?: boolean) => Promise<void>;
}

const RootName = "working-copies";
const DataName = "data";
const MetaName = "meta.json";
const ChunkSize = 4 * 1024 * 1024;

const originOf = ({ name, size, lastModified }: File): Origin => ({
  name,
  size,
  lastModified,
});

const sameOrigin = (a: Origin, b: Origin): boolean =>
  a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;

function writeMeta(store: ByteStore, meta: Meta): void {
  const bytes = new TextEncoder().encode(JSON.stringify(meta));
  writeExactly(store, bytes, 0);
  store.truncate(bytes.length);
}

const hasEdits = (meta: Meta): boolean => Object.keys(meta.edits).length > 0;

/** `null` when there is nothing to restore from this copy. */
async function readMeta(
  directory: FileSystemDirectoryHandle,
): Promise<Meta | null> {
  try {
    const handle = await directory.getFileHandle(MetaName);
    return JSON.parse(await (await handle.getFile()).text()) as Meta;
  } catch {
    return null;
  }
}

async function copyInto(store: ByteStore, file: File): Promise<void> {
  store.truncate(0);
  for (let at = 0; at < file.size; at += ChunkSize) {
    const chunk = await file.slice(at, at + ChunkSize).arrayBuffer();
    writeExactly(store, new Uint8Array(chunk), at);
  }
}

export interface WorkspaceOptions {
  /** Where copies live; the origin private file system by default. */
  readonly getRoot?: () => Promise<FileSystemDirectoryHandle>;
  /** Edits this close together share one flush to disk. */
  readonly flushDelay?: number;
}

export function createWorkspace({
  getRoot = () => navigator.storage.getDirectory(),
  flushDelay = 250,
}: WorkspaceOptions = {}): Workspace {
  const sessions = new Map<string, Session>();
  let opening: Promise<unknown> = Promise.resolve();

  const get = (id: string): Session => {
    const session = sessions.get(id);
    if (!session) throw new Error("The working copy is not open");
    return session;
  };

  const assertIntact = (session: Session) => {
    if (session.broken) {
      throw new Error("The working copy is damaged: close and reopen it");
    }
  };

  const enqueue = <A>(session: Session, run: () => A | Promise<A>) => {
    const result = session.queue.then(run);
    session.queue = result.catch(() => {});
    return result;
  };

  const flush = (session: Session) => {
    clearTimeout(session.flushTimer);
    session.flushTimer = undefined;
    session.metaStore.flush();
  };

  const setMeta = (session: Session, meta: Meta) => {
    writeMeta(session.metaStore, meta);
    session.meta = meta;
  };

  const fieldsOf = (view: FileDataView): FieldValues => {
    const values: Record<string, number | string> = {};
    for (const id of view.analysis?.fields.keys() ?? []) {
      const value = isEditable(id) ? view.getField(id) : null;
      if (value !== null) values[id] = value;
    }
    return values;
  };

  /** Find the copy with unsaved edits for this photo, and drop finished ones. */
  const findUnsaved = async (
    root: FileSystemDirectoryHandle,
    origin: Origin,
  ): Promise<{ id: string; edits: FieldValues } | null> => {
    const names: string[] = [];
    for await (const name of (root as OpfsDirectory).keys()) names.push(name);
    let found: { id: string; edits: FieldValues } | null = null;
    for (const name of names) {
      if (sessions.has(name)) continue;
      const meta = await readMeta(await root.getDirectoryHandle(name));
      if (meta && hasEdits(meta)) {
        if (sameOrigin(meta.origin, origin)) {
          found = { id: name, edits: meta.edits };
        }
        continue;
      }
      // Another tab may have it open, in which case the browser refuses.
      await root.removeEntry(name, { recursive: true }).catch(() => {});
    }
    return found;
  };

  const openNow = async (
    file: File,
    mimeType: string | undefined,
  ): Promise<OpenedCopy> => {
    const origin = originOf(file);
    for (const session of sessions.values()) {
      if (sameOrigin(session.meta.origin, origin)) {
        throw new Error("The photo is already open");
      }
    }
    const root = await (
      await getRoot()
    ).getDirectoryHandle(RootName, { create: true });
    const unsaved = await findUnsaved(root, origin);
    const id = unsaved?.id ?? crypto.randomUUID();
    const directory = await root.getDirectoryHandle(id, { create: true });

    const opened: ByteStore[] = [];
    const access = async (name: string) => {
      const handle = (await directory.getFileHandle(name, {
        create: true,
      })) as OpfsFile;
      const store = await handle.createSyncAccessHandle();
      opened.push(store);
      return store;
    };
    try {
      const store = await access(DataName);
      await copyInto(store, file);
      const metaStore = await access(MetaName);
      const meta: Meta = { origin, edits: unsaved?.edits ?? {} };
      writeMeta(metaStore, meta);
      metaStore.flush();

      const view = new FileDataView(store);
      view.setAnalysis(analyze(view, mimeType));
      if (view.analysis) {
        for (const [field, value] of Object.entries(meta.edits)) {
          view.setField(field, value);
        }
      }

      sessions.set(id, {
        root,
        store,
        metaStore,
        view,
        meta,
        flushTimer: undefined,
        broken: false,
        queue: Promise.resolve(),
      });
      return {
        session: id,
        status: unsaved ? "restored" : "fresh",
        fields: fieldsOf(view),
      };
    } catch (error) {
      sessions.delete(id);
      for (const store of opened) store.close();
      if (!unsaved) await root.removeEntry(id, { recursive: true });
      throw error;
    }
  };

  return {
    open: (file, mimeType) => {
      // One at a time, so two opens of one photo cannot both miss its copy.
      const result = opening.then(() => openNow(file, mimeType));
      opening = result.catch(() => {});
      return result;
    },

    edit: (sessionId, id, value) => {
      const session = get(sessionId);
      return enqueue(session, (): EditResult => {
        assertIntact(session);
        const { view, meta } = session;
        if (!view.analysis) return { ok: false, reason: "unsupportedFormat" };
        if (!isEditable(id)) return { ok: false, reason: "unknownField" };
        // Recorded first, so a crash during the write does not lose the edit.
        setMeta(session, { ...meta, edits: { ...meta.edits, [id]: value } });
        let plan: Plan;
        try {
          plan = view.setField(id, value);
        } catch (error) {
          session.broken = true;
          setMeta(session, meta);
          throw error;
        }
        if (plan._tag !== "ok" && plan._tag !== "relocated") {
          setMeta(session, meta);
          return { ok: false, reason: plan._tag };
        }
        clearTimeout(session.flushTimer);
        session.flushTimer = setTimeout(flush, flushDelay, session);
        return { ok: true, value: view.getField(id) };
      });
    },

    save: (sessionId, target) => {
      const session = get(sessionId);
      return enqueue(session, async (): Promise<SaveResult> => {
        assertIntact(session);
        const { view, meta } = session;
        const current = await target.getFile();
        if (!sameOrigin(originOf(current), meta.origin)) {
          return { ok: false, reason: "conflict" };
        }
        if (view.dirty.length === 0) return { ok: true, bytesWritten: 0 };

        const writable = await target.createWritable({
          keepExistingData: true,
        });
        let bytesWritten = 0;
        try {
          for (const { start, end } of view.dirty) {
            for (let at = start; at < end; at += ChunkSize) {
              const data = view.getBytes(at, Math.min(ChunkSize, end - at));
              await writable.write({ type: "write", position: at, data });
              bytesWritten += data.length;
            }
          }
          await writable.truncate(view.byteLength);
          await writable.close();
        } catch (error) {
          // Closing is what replaces the photo, so aborting leaves it intact.
          await writable.abort().catch(() => {});
          throw error;
        }
        view.clearDirty();
        setMeta(session, {
          origin: originOf(await target.getFile()),
          edits: {},
        });
        return { ok: true, bytesWritten };
      });
    },

    close: (sessionId, discard = false) => {
      const session = get(sessionId);
      return enqueue(session, async () => {
        flush(session);
        session.store.close();
        session.metaStore.close();
        sessions.delete(sessionId);
        if (discard || !hasEdits(session.meta)) {
          await session.root.removeEntry(sessionId, { recursive: true });
        }
      });
    },
  };
}
