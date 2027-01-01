import type { Preset } from "../presets/presets";
import type { Values } from "./tried";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import { editActionAtom, isLoadingEditsAtom } from "../edits/edits-atoms";
import { givePresetAtom } from "../presets/preset-atoms";

/** A step that someone asked for elsewhere than in the editor. */
export type NewStep =
  | {
      readonly _tag: "module";
      /** What edits know it by. */
      readonly id: string;
      readonly name: string;
      readonly values: Values;
    }
  | { readonly _tag: "preset"; readonly preset: Preset };

/** It waits for the editor to open, where edits load and are saved. */
export const askedStepAtom = keepAlive(make<NewStep | null>(null));

/** The one that the photo can have now. */
export const readyStepAtom = make((get) =>
  get(isLoadingEditsAtom) ? null : get(askedStepAtom),
);

/** Adds it at the end, and chooses it. */
export const addAskedStepAtom = writable(
  (get) => get(readyStepAtom),
  (ctx, _: void) => {
    const asked = ctx.get(readyStepAtom);
    if (!asked) return;
    ctx.set(askedStepAtom, null);
    if (asked._tag === "preset") {
      ctx.set(givePresetAtom, asked.preset);
      return;
    }
    const { id: module, name, values } = asked;
    const id = crypto.randomUUID();
    ctx.set(editActionAtom, { _tag: "addLayer", kind: "whole", id, name });
    const modules = { [module]: values };
    ctx.set(editActionAtom, { _tag: "applyModules", layer: id, modules });
  },
);
