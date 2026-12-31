import type { Storage } from "../lib/storage";
import { Buffer } from "node:buffer";
import { PartSize } from "@shikanime-studio/vfs/server";
import { Effect } from "effect";

/** Another storage, to see that nothing outside of R2's needs R2. */
export function memoryStorage() {
  const contents = new Map<string, Uint8Array<ArrayBuffer>>();
  const sessions = new Map<string, Map<string, Uint8Array>>();
  let last = 0;

  const storage: Storage = {
    largest: 4 * PartSize,
    together: 3,
    room: null,
    open: () =>
      Effect.sync(() => {
        const session = String(last++);
        sessions.set(session, new Map());
        return session;
      }),
    fill: ({ session }, part, bytes) =>
      Effect.sync(() => {
        const name = `part-${String(part)}`;
        sessions.get(session ?? "")?.set(name, bytes.slice());
        return name;
      }),
    finish: ({ id, session }, parts) =>
      Effect.sync(() => {
        const arrived = sessions.get(session ?? "");
        if (!arrived) return null;
        sessions.delete(session ?? "");
        const all = parts.map((name) => arrived.get(name) ?? new Uint8Array());
        contents.set(id, new Uint8Array(Buffer.concat(all)));
        return null;
      }),
    giveUp: ({ session }) =>
      Effect.sync(() => {
        sessions.delete(session ?? "");
      }),
    read: ({ id }, { offset, length }) =>
      Effect.sync(() => {
        const bytes = contents.get(id);
        return bytes
          ? new Blob([bytes.slice(offset, offset + length)]).stream()
          : null;
      }),
    erase: (gone) =>
      Effect.sync(() => {
        for (const { id } of gone) contents.delete(id);
      }),
  };
  return storage;
}
