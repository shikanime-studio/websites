import type { PhotoEdits } from "./edits";
import { z } from "zod";
import { photoEditsSchema } from "./edits";

const DatabaseName = "fade";
const StoreName = "edits";

/** A photo is recognised by its file, since handles carry no lasting id. */
export const photoKey = ({ name, size, lastModified }: File): string =>
  JSON.stringify([name, size, lastModified]);

const settled = <A>(request: IDBRequest<A>): Promise<A> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

let database: Promise<IDBDatabase> | undefined;

function openDatabase(): Promise<IDBDatabase> {
  database ??= (() => {
    const request = indexedDB.open(DatabaseName, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(StoreName);
    };
    return settled(request);
  })().catch((error: unknown) => {
    database = undefined;
    throw error;
  });
  return database;
}

async function write(key: string, edits: unknown): Promise<void> {
  const db = await openDatabase();
  const transaction = db.transaction(StoreName, "readwrite");
  transaction.objectStore(StoreName).put(edits, key);
  await new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
  });
}

const PendingKey = "fade-pending-edits";

/**
 * A page that is closing does not wait for the database. What is being saved is
 * first put in local storage, which is synchronous, and taken out once it is in
 * the database; what is still there on the next visit was cut short.
 */
async function finishPending(): Promise<void> {
  const text = localStorage.getItem(PendingKey);
  if (text === null) return;
  const pending = z.tuple([z.string(), photoEditsSchema]);
  const parsed = pending.safeParse(JSON.parse(text));
  if (parsed.success) await write(...parsed.data);
  if (localStorage.getItem(PendingKey) === text) {
    localStorage.removeItem(PendingKey);
  }
}

/** The saved edits, or `null` when there are none that can be read. */
export async function loadEdits(key: string): Promise<PhotoEdits | null> {
  await finishPending();
  const db = await openDatabase();
  const store = db.transaction(StoreName).objectStore(StoreName);
  const parsed = photoEditsSchema.safeParse(await settled(store.get(key)));
  return parsed.success ? parsed.data : null;
}

export async function saveEdits(key: string, edits: PhotoEdits): Promise<void> {
  const text = JSON.stringify([key, edits]);
  try {
    localStorage.setItem(PendingKey, text);
  } catch {
    // Full or blocked: only a page closing right now would lose the edit.
  }
  await write(key, edits);
  if (localStorage.getItem(PendingKey) === text) {
    localStorage.removeItem(PendingKey);
  }
}
