// @vitest-environment node
import type { Vfs } from "@shikanime-studio/vfs";
import type { PhotoEdits } from "../edits/edits";
import { contentsOf, makeMemory } from "@shikanime-studio/vfs";
import { Effect, Layer, Option, Result } from "effect";
import * as AtomRegistry from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  addLayer,
  addSplit,
  commit,
  createEdits,
  GlobalLayerId,
  patchLayer,
  setParam,
  showVersion,
  systemStamp,
} from "../edits/edits";
import { activeEditsAtom } from "../edits/edits-atoms";
import { isUntouched, sameHistory } from "../edits/edits-merge";
import { EditsStore, photoKey } from "../edits/edits-store";
import { readEdits, writeEdits } from "../edits/written-edits";
import { scanPlace } from "../photos/fs";
import { memoryPlace } from "../projects/place-fixture";
import { driveFolderFor, sendPhotos, syncEdits } from "./drive-sync";

type Drive = typeof Vfs.Service;
const { runPromise } = Effect;

/** Enough of a JPEG to be told by its first bytes. */
const jpeg = (rest: string) => [
  new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70]),
  rest,
];
const photo = (rest = "") => new Blob(jpeg(rest));

/** One computer or phone, with its own copy of the folder and its own edits. */
async function device(files: ReadonlyArray<readonly [string, Blob]>) {
  const { vfs } = await memoryPlace(files);
  const photos = await runPromise(scanPlace(vfs));
  const keys = new Map<string, string>();
  for (const { name, read } of photos) {
    keys.set(name, photoKey(await runPromise(read)));
  }
  const saved = new Map<string, PhotoEdits>();
  const registry = AtomRegistry.make();
  const settled = new Map();
  const store = Layer.succeed(EditsStore, {
    keys: Effect.sync(() => new Set(saved.keys())),
    remove: () => Effect.void,
    load: (key) => Effect.sync(() => Option.fromUndefinedOr(saved.get(key))),
    save: (key, edits) => Effect.sync(() => void saved.set(key, edits)),
  });
  const editsOf = (name: string) => saved.get(keys.get(name)!);
  return {
    registry,
    editsOf,
    /** As after a refresh of the page. */
    forget: () => settled.clear(),
    keyOf: (name: string) => keys.get(name)!,
    edit: (name: string, value: number) => {
      const before = editsOf(name) ?? createEdits(systemStamp);
      const after = setParam(before, GlobalLayerId, "light", "exposure", value);
      saved.set(keys.get(name)!, commit(after, systemStamp));
    },
    look: (name: string, version: string) =>
      saved.set(
        keys.get(name)!,
        showVersion(editsOf(name)!, version, systemStamp),
      ),
    sync: (drive: Drive, folder: string) =>
      syncEdits({ drive, folder, photos }, settled, registry).pipe(
        Effect.provide(store),
        runPromise,
      ),
    send: (drive: Drive, folder: string) =>
      runPromise(sendPhotos({ drive, folder, photos }, () => Effect.void)),
  };
}

const ellipse = {
  kind: "radial",
  ...{ x: 0.5, y: 0.5, size: 0.3, stretch: 2 },
  ...{ softness: 0.5, inverted: false },
} as const;

const names = ["a.jpg", "b.jpg"] as const;
const both = names.map((name) => [name, photo(name)] as const);

/** A drive with an empty folder, or one that holds the photos. */
const newDrive = async (files: typeof both | [] = both) => {
  const drive = await runPromise(makeMemory);
  const folder = await runPromise(driveFolderFor(drive, "shoot", new Set()));
  await (await device(files)).send(drive, folder);
  return { drive, folder };
};
const namesIn = async (drive: Drive, folder: string) =>
  (await runPromise(drive.list(folder))).map(({ name }) => name).sort();

describe("syncEdits", () => {
  it("has all devices end up with all edits, in whatever order", async () => {
    const action = fc.record({
      who: fc.nat(2),
      name: fc.constantFrom(...names),
      value: fc.integer({ min: -4, max: 4 }),
      kind: fc.constantFrom("edit", "edit", "sync", "together"),
    });
    await fc.assert(
      fc.asyncProperty(fc.array(action, { maxLength: 12 }), async (todo) => {
        const { drive, folder } = await newDrive();
        const devices = await Promise.all([0, 1, 2].map(() => device(both)));
        for (const { who, name, value, kind } of todo) {
          const one = devices[who]!;
          if (kind === "edit") one.edit(name, value);
          else if (kind === "sync") await one.sync(drive, folder);
          else
            await Promise.all(devices.map((each) => each.sync(drive, folder)));
        }
        const versions = new Set(
          devices.flatMap((each) =>
            names.flatMap((name) =>
              (each.editsOf(name)?.versions ?? [])
                .filter(({ parent }) => parent !== null)
                .map(({ id }) => id),
            ),
          ),
        );
        for (const each of [...devices, ...devices]) {
          expect(await each.sync(drive, folder)).toEqual([]);
        }
        const kept = new Set<string>();
        for (const name of names) {
          // Edits that change nothing are not worth a file.
          const [first, ...others] = devices
            .map((each) => each.editsOf(name))
            .map((edits) => (edits && isUntouched(edits) ? undefined : edits));
          for (const other of others) {
            expect(other === undefined).toBe(first === undefined);
            if (first && other) expect(sameHistory(first, other)).toBe(true);
          }
          first?.versions.forEach(({ id }) => kept.add(id));
        }
        expect([...versions].filter((id) => !kept.has(id))).toEqual([]);
      }),
      { numRuns: 60 },
    );
  });

  it("keeps both when another device writes between reading and writing", async () => {
    for (const isThere of [true, false]) {
      const { drive, folder } = await newDrive();
      const [one, other] = [await device(both), await device(both)];
      if (isThere) {
        one.edit("a.jpg", 1);
        await one.sync(drive, folder);
      }
      one.edit("a.jpg", 2);
      other.edit("a.jpg", 3);
      const added = [one, other].map(
        ({ editsOf }) => editsOf("a.jpg")!.versions.at(-1)!.id,
      );
      let isFirst = true;
      const intrude = Effect.suspend(() => {
        if (!isFirst) return Effect.void;
        isFirst = false;
        return Effect.promise(() => other.sync(drive, folder));
      });
      const busy: Drive = {
        ...drive,
        create: (file) => Effect.andThen(intrude, drive.create(file)),
        replace: (id, file) => Effect.andThen(intrude, drive.replace(id, file)),
      };
      expect(await one.sync(busy, folder)).toEqual([]);
      const entries = await runPromise(drive.list(folder));
      const { id } = entries.find(({ name }) => name === "a.jpg.fade.json")!;
      const text = await (await runPromise(drive.file(id))).text();
      const { versions } = Result.getOrThrow(readEdits(text));
      const ids = new Set(versions.map((version) => version.id));
      expect(added.every((id) => ids.has(id))).toBe(true);
    }
  });

  it("reads and writes nothing when nothing changed", async () => {
    const { drive, folder } = await newDrive();
    const one = await device(both);
    one.edit("a.jpg", 1);
    await one.sync(drive, folder);
    const silent: Drive = {
      ...drive,
      file: () => Effect.die("read"),
      create: () => Effect.die("written"),
      replace: () => Effect.die("written"),
    };
    expect(await one.sync(silent, folder)).toEqual([]);
  });

  it("puts edits of another device on screen, and keeps a drag going", async () => {
    const { drive, folder } = await newDrive();
    const [mine, theirs] = [await device(both), await device(both)];
    const key = mine.keyOf("a.jpg");
    const before = createEdits(systemStamp);
    mine.registry.set(activeEditsAtom, { key, edits: before, saved: before });
    theirs.edit("a.jpg", 2);
    await theirs.sync(drive, folder);
    await mine.sync(drive, folder);
    const shown = mine.registry.get(activeEditsAtom)!;
    expect(sameHistory(shown.edits, theirs.editsOf("a.jpg")!)).toBe(true);

    const dragged = setParam(
      shown.edits,
      GlobalLayerId,
      "light",
      "exposure",
      3,
    );
    const during = { key, edits: dragged, saved: shown.edits };
    mine.registry.set(activeEditsAtom, during);
    mine.forget();
    await mine.sync(drive, folder);
    expect(mine.registry.get(activeEditsAtom)).toBe(during);
  });

  it("does not write over edits of a newer Fade, nor over another file", async () => {
    const { drive, folder } = await newDrive();
    const one = await device(both);
    for (const [name, text, tag] of [
      ["a.jpg", '{"format":99,"edits":{}}', "EditsTooNew"],
      ["b.jpg", "notes", "EditsUnreadable"],
    ] as const) {
      const contents = contentsOf(new Blob([text]));
      const { id } = await runPromise(
        drive.create({ folder, name: `${name}.fade.json`, ...contents }),
      );
      one.edit(name, 1);
      const problems = await one.sync(drive, folder);
      expect(
        problems.find((problem) => problem.name === name)?.error._tag,
      ).toBe(tag);
      const file = await runPromise(drive.file(id));
      expect(await file.text()).toBe(text);
    }
  });
});

describe("sendPhotos", () => {
  it("sends each photo once, and leaves another of its name alone", async () => {
    const { drive, folder } = await newDrive([]);
    const one = await device(both);
    const other = await device([["a.jpg", photo("another")]]);
    const first = await one.send(drive, folder);
    expect([first.problems, first.strangers]).toEqual([[], []]);
    const entries = await runPromise(drive.list(folder));

    other.edit("a.jpg", 1);
    const { strangers } = await other.send(drive, folder);
    await other.sync(drive, folder);
    await one.send(drive, folder);
    expect(strangers).toEqual(["a.jpg"]);
    expect(await runPromise(drive.list(folder))).toEqual(entries);
    expect(await namesIn(drive, folder)).toEqual([...names]);
  });
});

describe("driveFolderFor", () => {
  it("is shared by devices, and not by two folders of one device", async () => {
    const { drive, folder } = await newDrive();
    const again = await runPromise(driveFolderFor(drive, "shoot", new Set()));
    expect(again).toBe(folder);
    const used = new Set([folder]);
    const second = await runPromise(driveFolderFor(drive, "shoot", used));
    expect(second).not.toBe(folder);
    const [home] = await runPromise(drive.list(drive.root));
    expect(await namesIn(drive, home!.id)).toEqual(["shoot", "shoot (2)"]);
  });
});

describe("the file of edits", () => {
  it("does not say which older version one device looks at", async () => {
    const { drive, folder } = await newDrive();
    const [mine, theirs] = [await device(both), await device(both)];
    mine.edit("a.jpg", 1);
    mine.edit("a.jpg", 2);
    const newest = mine.editsOf("a.jpg")!;
    mine.look("a.jpg", newest.versions[1]!.id);
    const older = mine.editsOf("a.jpg")!;

    for (const each of [mine, theirs, mine]) await each.sync(drive, folder);
    // Another device opens on the newest, and this one stays where it was.
    expect(theirs.editsOf("a.jpg")).toEqual(newest);
    expect(mine.editsOf("a.jpg")).toEqual(older);
    expect(older.shown).toBe(newest.versions[1]!.id);
  });

  it("says which format it has", async () => {
    const plain = createEdits(systemStamp);
    const split = addSplit(plain, systemStamp);
    for (const [edits, format] of [
      [plain, 1],
      [split, 2],
      [patchLayer(plain, GlobalLayerId, { picture: "0".repeat(32) }), 4],
      [addLayer(plain, "radial", systemStamp, { mask: ellipse }), 7],
    ] as const) {
      const text = writeEdits(edits);
      expect(JSON.parse(text)).toMatchObject({ format });
      expect(Result.getOrThrow(readEdits(text))).toEqual(edits);
    }
  });
});
