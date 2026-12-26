import type { FileSource } from "./file-source";
import { Effect } from "effect";
import { family, make } from "effect/reactivity/Atom";
import { readShown, readText } from "./file-source";

/**
 * What the components show, one atom per file. A file is read once however
 * many places show it, and let go once none does.
 */

/** Enough to see what a text is about, even on a tall screen. */
const TextLimit = 64 * 1024;

const urlAtoms = (type: string | undefined) =>
  family((source: FileSource) =>
    make(
      Effect.gen(function* () {
        const shown = yield* readShown(source, type);
        if (typeof shown === "string") return shown;
        return yield* Effect.acquireRelease(
          Effect.sync(() => URL.createObjectURL(shown)),
          (url) => Effect.sync(() => URL.revokeObjectURL(url)),
        );
      }),
    ),
  );

// Not a family of families: those are held weakly, so the inner one could be
// dropped, and its files read again, while something still shows them.
const byType = new Map<string | undefined, ReturnType<typeof urlAtoms>>();

/** An address that an element can show the file from. */
export function previewUrlAtom(source: FileSource, type: string | undefined) {
  const atoms = byType.get(type) ?? urlAtoms(type);
  byType.set(type, atoms);
  return atoms(source);
}

export const previewTextAtom = family((source: FileSource) =>
  make(readText(source, TextLimit)),
);
