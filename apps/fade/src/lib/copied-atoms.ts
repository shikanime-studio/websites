import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { PasteOptions } from "./copied";
import type { Graph } from "./edit-graph";
import type { FileItem } from "./fs";
import { Effect, Option } from "effect";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import { defaultPasteOptions, pasteInto, rangeOf } from "./copied";
import { editsRuntime } from "./edit-session";
import { createEdits, systemStamp } from "./edits";
import { activeEditsAtom } from "./edits-atoms";
import { EditsStore, photoKey } from "./edits-store";
import {
  galleryActionAtom,
  galleryFilesAtom,
  selectedItemAtom,
} from "./gallery-atoms";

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
  return get(galleryFilesAtom).filter(({ handle }) => names.has(handle.name));
});

export interface PickAction {
  readonly index: number;
  /** `one` more or less, or `all` from the photo on screen. */
  readonly more?: "one" | "all" | undefined;
}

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
    const nameOf = ({ handle }: FileItem) => handle.name;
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
export const pasteOn = Effect.fnUntraced(function* (
  file: File,
  copied: Graph,
  options: PasteOptions,
  registry: AtomRegistry,
) {
  const store = yield* EditsStore;
  const key = photoKey(file);
  /** The session of the photo on screen saves what is changed here. */
  const pasteOnScreen = () => {
    const active = registry.get(activeEditsAtom);
    if (active?.key !== key) return false;
    const edits = pasteInto(active.edits, copied, options, systemStamp);
    if (edits !== active.edits) {
      registry.set(activeEditsAtom, { ...active, edits });
    }
    return true;
  };
  if (pasteOnScreen()) return;
  const stored = yield* store.load(key);
  if (pasteOnScreen()) return;
  const before = Option.getOrElse(stored, () => createEdits(systemStamp));
  const edits = pasteInto(before, copied, options, systemStamp);
  if (edits === before) return;
  yield* store.save(key, edits);
  // It was opened before this was saved, and does not have it.
  pasteOnScreen();
});

/**
 * Paste what was copied. A photo that cannot be read or saved does not keep the
 * others from having it. Answers with how many do, and how many do not.
 */
export const pasteAtom = editsRuntime.fn((_: void, get) =>
  Effect.gen(function* () {
    const copied = get(copiedEditsAtom);
    const options = get(pasteOptionsAtom);
    const targets = copied ? get(pasteTargetsAtom) : [];
    const results = yield* Effect.forEach(targets, ({ handle }) =>
      Effect.tryPromise(() => handle.getFile()).pipe(
        Effect.flatMap((file) => pasteOn(file, copied!, options, get.registry)),
        Effect.as(true),
        Effect.catch((error) =>
          Effect.as(Effect.logError("Could not paste the edits:", error), false),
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
