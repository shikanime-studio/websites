import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { PagePolicy } from "../policy";
import { BrowserKeyValueStore } from "@effect/platform-browser";
import { Memory, Tool } from "@shikanime-studio/harness";
import { Effect, Schema } from "effect";
import { keepAlive, kvs, runtime } from "effect/reactivity/Atom";

/** What the assistant was told to remember, kept in this browser. */

export const notesAtom = keepAlive(
  kvs({
    runtime: runtime(BrowserKeyValueStore.layerLocalStorage),
    key: "fade-assistant-notes",
    schema: Schema.Array(Memory.Note),
    defaultValue: (): ReadonlyArray<Memory.Note> => [],
  }),
);

/** One that no note has, in few signs, as a model has to write it. */
const nextId = (notes: ReadonlyArray<Memory.Note>): string => {
  const numbers = notes.map(({ id }) => Number(id.replace("note-", "")));
  return `note-${Math.max(0, ...numbers.filter(Number.isInteger)) + 1}`;
};

const refuse = (message: string) => Effect.fail(new Tool.Refused({ message }));

/** Where the assistant finds them, and adds to them. */
export const notesIn = (
  registry: AtomRegistry,
  {
    mostNotes,
    longestNote,
  }: Pick<PagePolicy["ask"], "longestNote" | "mostNotes">,
): Memory.Store => ({
  notes: Effect.sync(() => registry.get(notesAtom)),
  add: (text) =>
    Effect.suspend(() => {
      const notes = registry.get(notesAtom);
      const same = notes.find((note) => note.text === text);
      if (same) return Effect.succeed(same.id);
      if (text.length > longestNote) {
        return refuse(`Say it in no more than ${longestNote} letters.`);
      }
      if (notes.length >= mostNotes) {
        return refuse("There is no room. Forget a note that matters less.");
      }
      const id = nextId(notes);
      registry.set(notesAtom, [...notes, { id, text }]);
      return Effect.succeed(id);
    }),
  remove: (id) =>
    Effect.sync(() =>
      registry.update(notesAtom, (notes) =>
        notes.filter((note) => note.id !== id),
      ),
    ),
});
