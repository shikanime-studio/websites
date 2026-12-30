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
const NoteSchema = Schema.fromJsonString(Schema.Array(Schema.String));

const notes = (): Storage | null =>
  typeof window === "undefined" ? null : window.sessionStorage;

/** Before a drawing with these, and with none once it is done. */
export function noteDrawing(ids: readonly string[]): void {
  // Storage can be full or blocked. Then a crash is only not remembered.
  attempt(() => {
    if (ids.length === 0) notes()?.removeItem(NoteKey);
    else notes()?.setItem(NoteKey, Schema.encodeSync(NoteSchema)(ids));
  }, undefined);
}

/** What was being drawn when the tab ended without a goodbye. */
export function takeNote(): readonly string[] {
  const note = notes()?.getItem(NoteKey) ?? null;
  noteDrawing([]);
  return Option.getOrElse(
    Schema.decodeUnknownOption(NoteSchema)(note),
    () => [],
  );
}

/** Switches off what the last tab did not survive. Until the result is run. */
export function watchEffects(registry: AtomRegistry) {
  const ids = takeNote();
  if (ids.length > 0) registry.set(slowEffectsAtom, { ids, isSlow: true });
  // Leaving a page in the middle of a drawing is no crash.
  const leave = () => noteDrawing([]);
  window.addEventListener("pagehide", leave);
  return () => window.removeEventListener("pagehide", leave);
}
