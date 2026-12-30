import * as fc from "fast-check";
import { expect, it } from "vitest";
import { filesIn } from "./dropped-files";

type Tree =
  | string
  | { readonly name: string; readonly inside: readonly Tree[] };

const name = fc.stringMatching(/^[a-z]{1,6}$/);
const { tree } = fc.letrec<{ tree: Tree }>((tie) => ({
  tree: fc.oneof(
    { maxDepth: 4 },
    name,
    fc.record({ name, inside: fc.array(tie("tree"), { maxLength: 5 }) }),
  ),
}));

/** What a browser makes of it, with what is in a folder two at a time. */
const entryOf = (one: Tree): FileSystemEntry => {
  const isFile = typeof one === "string";
  const inside = isFile ? [] : one.inside.map(entryOf);
  return {
    name: isFile ? one : one.name,
    isFile,
    isDirectory: !isFile,
    file: (found: (file: File) => void) => {
      found(new File(["x"], isFile ? one : one.name));
    },
    createReader: () => {
      const left = [...inside];
      return {
        readEntries: (found: (entries: FileSystemEntry[]) => void) => {
          found(left.splice(0, 2));
        },
      };
    },
  } as unknown as FileSystemEntry;
};

const namesIn = (one: Tree): string[] =>
  typeof one === "string" ? [one] : one.inside.flatMap(namesIn);

it("finds every file, however deep it is, and stops at the most", async () => {
  await fc.assert(
    fc.asyncProperty(tree, fc.nat(12), async (tree, most) => {
      const all = namesIn(tree);
      const found = await filesIn(entryOf(tree), Infinity);
      expect(found.map((file) => file.name).sort()).toEqual(all.sort());
      const some = await filesIn(entryOf(tree), most);
      expect(some.map((file) => file.name)).toEqual(
        found.slice(0, most).map((file) => file.name),
      );
    }),
  );
});

it("leaves out what a system keeps in folders for itself", async () => {
  const own = fc.constantFrom(".DS_Store", "Thumbs.db", "desktop.ini", "._a");
  await fc.assert(
    fc.asyncProperty(own, name, async (own, name) => {
      const folder = entryOf({ name: "f", inside: [own, name] });
      const found = await filesIn(folder, Infinity);
      expect(found.map((file) => file.name)).toEqual([name]);
    }),
  );
});
