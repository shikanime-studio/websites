import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { FileItem } from "../photos/fs";
import type { PasteOptions } from "./copied";
import type { Graph } from "./edit-graph";
import { Effect, Result } from "effect";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import { editsKeyOf } from "../photos/fs";
import {
  galleryActionAtom,
  galleryFilesAtom,
  selectedItemAtom,
} from "../photos/gallery-atoms";
import { changeEdits } from "./change-edits";
import { defaultPasteOptions, pasteInto, rangeOf } from "./copied";
import { editsRuntime } from "./edit-session";
import { systemStamp } from "./edits";
import { activeEditsAtom } from "./edits-atoms";

const copiedAtom = keepAlive(make<Graph | null>(null));

/** The edits that were copied last. Setting it copies those on screen. */
export const copiedEditsAtom = writable(
  (get) => get(copiedAtom),
  (ctx, _: void) => {
    const active = ctx.get(activeEditsAtom);
    if (active) ctx.set(copiedAtom, active.edits.draft);
  },
);

export const pasteOptionsAtom = keepAlive(
  make<PasteOptions>(defaultPasteOptions),
);

const chosenNamesAtom = keepAlive(make<ReadonlySet<string>>(new Set<string>()));

/** The photos that were chosen together, if more than the one on screen. */
export const chosenFilesAtom = make((get): readonly FileItem[] => {
  const names = get(chosenNamesAtom);
  return get(galleryFilesAtom).filter(({ name }) => names.has(name));
});

export interface PickAction {
  readonly index: number;
  /** `one` more or less, or `all` from the photo on screen. */
  readonly more?: "one" | "all" | undefined;
}

/** As in a file manager: Control for one more or less, Shift for all between. */
export const howToPick = (keys: {
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly shiftKey: boolean;
}): Pick<PickAction, "more"> => {
  if (keys.shiftKey) return { more: "all" };
  return { more: keys.ctrlKey || keys.metaKey ? "one" : undefined };
};

/** Go to a photo, or choose it together with others. */
export const pickAtom = writable(
  () => null,
  (ctx, { index, more }: PickAction) => {
    const files = ctx.get(galleryFilesAtom);
    const shown = ctx.get(selectedItemAtom);
    const picked = files[index];
    if (!picked) return;
    if (!more || !shown) {
      ctx.set(chosenNamesAtom, new Set());
      ctx.set(galleryActionAtom, { _tag: "select", index });
      return;
    }
    const nameOf = ({ name }: FileItem) => name;
    const before = new Set([...ctx.get(chosenNamesAtom), nameOf(shown)]);
    if (more === "all") {
      const range = rangeOf(files, files.indexOf(shown), index).map(nameOf);
      ctx.set(chosenNamesAtom, new Set([...before, ...range]));
      return;
    }
    // The one on screen is always among them.
    const name = nameOf(picked);
    if (before.has(name) && picked !== shown) before.delete(name);
    else before.add(name);
    ctx.set(chosenNamesAtom, before.size > 1 ? before : new Set());
  },
);

const isPhoto = ({ mimeType }: FileItem) => mimeType?.startsWith("image/");

/** What to paste on: the photos chosen together, or else the one on screen. */
export const pasteTargetsAtom = make((get): readonly FileItem[] => {
  const chosen = get(chosenFilesAtom);
  const shown = get(selectedItemAtom);
  return (chosen.length > 0 ? chosen : shown ? [shown] : []).filter(isPhoto);
});

/** Paste on a photo, which may be the one on screen or become it meanwhile. */
export const pasteOn = (
  key: string,
  copied: Graph,
  options: PasteOptions,
  registry: AtomRegistry,
) =>
  changeEdits(
    key,
    (edits) => Result.succeed(pasteInto(edits, copied, options, systemStamp)),
    registry,
  );

/**
 * Paste what was copied. A photo that cannot be read or saved does not keep the
 * others from having it. Answers with how many do, and how many do not.
 */
export const pasteAtom = editsRuntime.fn((_: void, get) =>
  Effect.gen(function* () {
    const copied = get(copiedEditsAtom);
    const options = get(pasteOptionsAtom);
    const targets = copied ? get(pasteTargetsAtom) : [];
    const results = yield* Effect.forEach(targets, (item) =>
      editsKeyOf(item).pipe(
        Effect.flatMap((key) => pasteOn(key, copied!, options, get.registry)),
        Effect.as(true),
        Effect.catch((error) =>
          Effect.as(
            Effect.logError("Could not paste the edits:", error),
            false,
          ),
        ),
      ),
    );
    const pasted = results.filter(Boolean).length;
    return { pasted, failed: results.length - pasted };
  }),
);

export const canPasteAtom = make(
  (get) =>
    get(copiedEditsAtom) !== null &&
    get(pasteTargetsAtom).length > 0 &&
    !get(pasteAtom).waiting,
);
