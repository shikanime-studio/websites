import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import { Option, Schema } from "effect";
import { writable } from "effect/reactivity/Atom";
import { attempt } from "../attempt";
import { settingActionAtom, settingsAtom } from "../settings";

/**
 * An effect whose shader does not end can hold up all that the GPU draws, up to
 * the whole tab. So one that takes too long is switched off, and stays so. If
 * the tab did not survive it, the next one finds a note about what was drawn.
 */

/** Ids of those that were switched off since they took too long. */
export const slowEffectsAtom = writable(
  (get) => get(settingsAtom).pluginsSlow ?? [],
  (
    ctx,
    change: { readonly ids: readonly string[]; readonly isSlow: boolean },
  ) => {
    const { pluginsSlow = [], pluginsOff = [] } = ctx.get(settingsAtom);
    const without = (all: readonly string[]) =>
      all.filter((id) => !change.ids.includes(id));
    const next = (all: readonly string[]) =>
      change.isSlow ? [...without(all), ...change.ids] : without(all);
    ctx.set(settingActionAtom, {
      _tag: "set",
      id: "pluginsSlow",
      value: next(pluginsSlow),
    });
    ctx.set(settingActionAtom, {
      _tag: "set",
      id: "pluginsOff",
      value: next(pluginsOff),
    });
  },
);

/** For one tab: another may be drawing the same just now. */
const NoteKey = "fade-drawing-effects";
const NoteSchema = Schema.fromJsonString(
  Schema.Struct({
    /** When the page was loaded that draws them. */
    loadedAt: Schema.Finite,
    effects: Schema.Array(Schema.String),
  }),
);

const notes = (): Storage | null =>
  typeof window === "undefined" ? null : window.sessionStorage;

const thisLoad = () => performance.timeOrigin;

/** Before a drawing with these, and with none once it is done. */
export function noteDrawing(
  effects: readonly string[],
  loadedAt = thisLoad(),
): void {
  // Storage can be full or blocked. Then a crash is only not remembered.
  attempt(() => {
    if (effects.length === 0) return notes()?.removeItem(NoteKey);
    const note = Schema.encodeSync(NoteSchema)({ loadedAt, effects });
    notes()?.setItem(NoteKey, note);
  }, undefined);
}

/**
 * What was being drawn when the tab ended without a goodbye. What this load of
 * the page draws itself is still going on, and its note stays.
 */
export function takeNote(loadedAt = thisLoad()): readonly string[] {
  const note = Schema.decodeUnknownOption(NoteSchema)(
    notes()?.getItem(NoteKey) ?? null,
  );
  if (Option.isSome(note) && note.value.loadedAt === loadedAt) return [];
  noteDrawing([]);
  return Option.match(note, {
    onNone: () => [],
    onSome: ({ effects }) => effects,
  });
}

/** Switches off what the last tab did not survive. Until the result is run. */
export function watchEffects(registry: AtomRegistry, loadedAt = thisLoad()) {
  const ids = takeNote(loadedAt);
  if (ids.length > 0) registry.set(slowEffectsAtom, { ids, isSlow: true });
  // Leaving a page in the middle of a drawing is no crash.
  const leave = () => noteDrawing([]);
  window.addEventListener("pagehide", leave);
  return () => window.removeEventListener("pagehide", leave);
}
