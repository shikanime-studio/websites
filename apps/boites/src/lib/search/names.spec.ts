import type { Changes, Placed } from "@shikanime-studio/boites-sdk/boxes";
import type { Entry } from "@shikanime-studio/vfs";
import { Effect } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { catchUp, find, NoNames } from "./names";

const Root = "root";

const entryOf = (id: string, name: string, kind: Entry["kind"]): Entry =>
  kind === "folder"
    ? { kind, id, name }
    : { kind, id, name, size: 1, modifiedAt: 0, revision: id };

/** Folders in folders, with files, each called something. */
const tree = (name: fc.Arbitrary<string>) =>
  fc
    .array(
      fc.record({
        name,
        kind: fc.constantFrom("file" as const, "folder" as const),
        /** Which of the folders before it holds it. */
        above: fc.nat(),
      }),
      { maxLength: 12 },
    )
    .map((all) => {
      const folders = [Root];
      return all.map(({ name, kind, above }, at): Placed => {
        const id = `id-${String(at)}`;
        const folder = folders[above % folders.length] ?? Root;
        if (kind === "folder") folders.push(id);
        return { folder, entry: entryOf(id, name, kind) };
      });
    });

describe("finding by name", () => {
  it("finds what has every word, and nothing else, with the way to it", async () => {
    await fc.assert(
      fc.property(
        tree(fc.stringMatching(/^[abc]{1,4}$/)),
        fc.array(fc.stringMatching(/^[abc]{1,2}$/), {
          minLength: 1,
          maxLength: 3,
        }),
        (placed, words) => {
          const found = find(placed, Root, words.join(" "));
          const wanted = placed.filter(({ entry: { name } }) =>
            words.every((word) => name.includes(word)),
          );
          expect(new Set(found.map(({ entry }) => entry))).toEqual(
            new Set(wanted.map(({ entry }) => entry)),
          );
          for (const { entry, path } of found) {
            const way = [Root, ...path.map(({ id }) => id), entry.id];
            for (const [level, id] of way.slice(1).entries()) {
              const step = placed.find((one) => one.entry.id === id);
              expect(step?.folder).toBe(way[level]);
            }
          }
        },
      ),
    );
  });

  it("finds a name however it was typed, and nothing for no words", async () => {
    await fc.assert(
      fc.property(
        fc.stringMatching(/^[éàüçñ]{1,6}$/),
        fc.constantFrom("NFC", "NFD"),
        (name, form) => {
          const placed = [{ folder: Root, entry: entryOf("1", name, "file") }];
          const typed = name.toUpperCase().normalize(form);
          expect(find(placed, Root, ` ${typed} `)).toHaveLength(1);
          expect(find(placed, Root, "  ")).toEqual([]);
        },
      ),
    );
  });

  it("leaves out what no way leads to", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 1, max: 5 }), (length) => {
        // Each folder is in the next one, and the last in the first.
        const ring = Array.from({ length }, (_, at) => ({
          folder: String((at + 1) % length),
          entry: entryOf(String(at), "a", "folder"),
        }));
        expect(find(ring, Root, "a")).toEqual([]);
      }),
    );
  });
});

type Step =
  | { readonly put: number; readonly name: string }
  | { readonly drop: number };

const step: fc.Arbitrary<Step> = fc.oneof(
  fc.record({ put: fc.nat(5), name: fc.string() }),
  fc.record({ drop: fc.nat(5) }),
);

/** A box that tells its changes in parts, and forgets them when told to. */
function boxOf(steps: readonly Step[], length: number, forgotten: number) {
  const now = new Map<string, { at: number; name: string | null }>();
  for (const [at, one] of steps.entries()) {
    const id = String("put" in one ? one.put : one.drop);
    now.set(id, { at: at + 1, name: "put" in one ? one.name : null });
  }
  const all = [...now].sort(([, a], [, b]) => a.at - b.at);
  const ask = (since: string | undefined): Effect.Effect<Changes> => {
    const [from = 0, heard = forgotten] = since?.split(".").map(Number) ?? [];
    if (heard < forgotten && from < forgotten) {
      return Effect.succeed({ kind: "reset" });
    }
    const news = all.filter(([, { at }]) => at > from);
    const page = news.slice(0, length);
    return Effect.succeed({
      kind: "changes",
      changed: page.flatMap(([id, { name }]) =>
        name === null
          ? []
          : [{ folder: Root, entry: entryOf(id, name, "file") }],
      ),
      removed: page.flatMap(([id, { name }]) => (name === null ? [id] : [])),
      next: `${String(page.at(-1)?.[1].at ?? from)}.${String(forgotten)}`,
      more: news.length > length ? "yes" : "no",
    });
  };
  const names = all.flatMap(([id, { name }]) =>
    name === null ? [] : [[id, name] as const],
  );
  return { ask, names: new Map(names) };
}

it("knows what is there, however long it was away", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.array(step, { maxLength: 12 }),
      fc.array(step, { maxLength: 12 }),
      fc.integer({ min: 1, max: 4 }),
      fc.boolean(),
      async (before, since, length, hasForgotten) => {
        const first = boxOf(before, length, 0);
        const then = boxOf(
          [...before, ...since],
          length,
          hasForgotten ? before.length + 1 : 0,
        );
        const known = await Effect.runPromise(catchUp(NoNames, first.ask));
        const now = await Effect.runPromise(catchUp(known, then.ask));
        expect(
          new Map(now.placed.map(({ entry }) => [entry.id, entry.name])),
        ).toEqual(then.names);
      },
    ),
  );
});
