import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import type { FileItem } from "../photos/fs";
import type { PasteOptions } from "./copied";
import type { Graph } from "./edit-graph";
import type { PhotoEdits } from "./edits";
import { Effect } from "effect";
import { keepAlive, make, writable } from "effect/reactivity/Atom";
import { chosenFilesAtom, isPhoto } from "../photos/chosen-atoms";
import { selectedItemAtom } from "../photos/gallery-atoms";
import { defaultPasteOptions, pasteInto } from "./copied";
import { editsRuntime } from "./edit-session";
import { systemStamp } from "./edits";
import { activeEditsAtom } from "./edits-atoms";
import { changeAll, changeOne } from "./together-atoms";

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

/** What to paste on: the photos chosen together, or else the one on screen. */
export const pasteTargetsAtom = make((get): readonly FileItem[] => {
  const chosen = get(chosenFilesAtom);
  const shown = get(selectedItemAtom);
  return (chosen.length > 0 ? chosen : shown ? [shown] : []).filter(isPhoto);
});

const pasting = (copied: Graph, options: PasteOptions) => (edits: PhotoEdits) =>
  pasteInto(edits, copied, options, systemStamp);

/** Paste on a photo, which may be the one on screen or become it meanwhile. */
export const pasteOn = (
  key: string,
  copied: Graph,
  options: PasteOptions,
  registry: AtomRegistry,
) => changeOne(key, pasting(copied, options), registry);

/**
 * Paste what was copied. A photo that cannot be read or saved does not keep the
 * others from having it. Without options, it goes by those of the Copy tile.
 * Answers with how many do, and how many do not.
 */
export const pasteAtom = editsRuntime.fn((options: PasteOptions | void, get) =>
  Effect.gen(function* () {
    const copied = get(copiedEditsAtom);
    const targets = copied ? get(pasteTargetsAtom) : [];
    if (!copied || targets.length === 0) return { pasted: 0, failed: 0 };
    const change = pasting(copied, options ?? get(pasteOptionsAtom));
    const { failed } = yield* changeAll(targets, change, get.registry);
    return { pasted: targets.length - failed, failed };
  }),
);

export const canPasteAtom = make(
  (get) =>
    get(copiedEditsAtom) !== null &&
    get(pasteTargetsAtom).length > 0 &&
    !get(pasteAtom).waiting,
);
