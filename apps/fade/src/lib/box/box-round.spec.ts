// @vitest-environment node
import type { Vfs } from "@shikanime-studio/vfs";
import type { PhotoEdits } from "../edits/edits";
import type { Project } from "../projects/projects";
import type { Flag, Rating, StarCount } from "../ratings/ratings";
import type { Memory } from "./box-sidecars";
import { tiffWith } from "@shikanime-studio/images/testings/tiff-with-notes";
import { contentsOf, makeMemory, NotFound } from "@shikanime-studio/vfs";
import { Effect, Option } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  commit,
  createEdits,
  GlobalLayerId,
  isSaved,
  setParam,
  systemStamp,
} from "../edits/edits";
import { addEdits, isUntouched } from "../edits/edits-merge";
import {
  addPhotos,
  createProject,
  projectKey,
  sourceOf,
} from "../projects/projects";
import { NotRated } from "../ratings/ratings";
import { takeOut } from "./box-files";
import { syncRound } from "./box-round";

const { runPromise } = Effect;
type Files = typeof Vfs.Service;
const BoxId = "box";

/** Someone's browser, with its own copy of the project. */
function device(files: Files, mayChange = true) {
  const own = new Map<string, File>();
  const edits = new Map<string, PhotoEdits>();
  const ratings = new Map<string, Rating>();
  let memory: Memory = { same: new Map(), agreed: new Map() };
  let project: Project = {
    ...createProject("shoot", systemStamp),
    shared: BoxId,
  };
  const folder = sourceOf("folder", "shoot", "browser");
  /** What everyone calls a photo, by what it is called in the box. */
  const idOf = (name: string) =>
    project.photos.find((photo) => photo.name === name)?.id;
  const keyOf = (name: string) => {
    const id = idOf(name);
    return id === undefined ? undefined : projectKey(project.id, id);
  };
  return {
    names: () => project.photos.map(({ name }) => name).sort(),
    project: () => project,
    editsOf: (name: string) => edits.get(keyOf(name) ?? ""),
    ratingOf: (name: string) => ratings.get(keyOf(name) ?? "") ?? NotRated,
    /** As after a refresh of the page. */
    forget: () => {
      memory = { ...memory, same: new Map() };
    },
    add: (name: string, content: string) => {
      const file = new File([content], name);
      own.set(name, file);
      const one = { file: name, fileName: name, size: file.size };
      project = addPhotos(project, folder, [one], systemStamp);
    },
    remove: (name: string) => {
      const id = idOf(name);
      if (id !== undefined) project = takeOut(project, new Set([id]));
    },
    edit: (
      name: string,
      value: number,
      as: "draft" | "version" = "version",
    ) => {
      const key = keyOf(name);
      if (key === undefined) return;
      const before = edits.get(key) ?? createEdits(systemStamp);
      const after = setParam(before, GlobalLayerId, "light", "exposure", value);
      edits.set(key, as === "draft" ? after : commit(after, systemStamp));
    },
    rate: (name: string, rating: Rating) => {
      const key = keyOf(name);
      if (key !== undefined) ratings.set(key, rating);
    },
    sync: () =>
      syncRound(
        { id: BoxId, vfs: files, mayChange },
        {
          progress: () => Effect.void,
          show: () => Effect.void,
          change: (update) =>
            Effect.sync(() => {
              project = update(project);
              return Option.some(project);
            }),
          read: (id) =>
            Effect.suspend(() => {
              const photo = project.photos.find((photo) => photo.id === id);
              const file =
                photo?.source === folder.id ? own.get(photo.file) : undefined;
              return file
                ? Effect.succeed(file)
                : Effect.fail(new NotFound({ id }));
            }),
          edits: (key) => Effect.sync(() => edits.get(key)),
          takeEdits: (key, theirs) =>
            Effect.sync(() => {
              const mine = edits.get(key);
              const all = mine ? addEdits(mine, theirs, systemStamp) : theirs;
              edits.set(key, all);
              return all;
            }),
          rating: (key) => Effect.sync(() => ratings.get(key) ?? NotRated),
          takeRating: (key, change) =>
            Effect.sync(() => {
              const before = ratings.get(key) ?? NotRated;
              ratings.set(key, { ...before, ...change });
            }),
          draw: (_key, _edits, notes) =>
            Effect.succeed(new Blob([tiffWith(notes)], { type: "image/tiff" })),
        },
        memory,
        (keys) => keys[0] ?? "",
      ).pipe(runPromise),
  };
}

type Device = ReturnType<typeof device>;

const settle = async (devices: readonly Device[]) => {
  for (let round = 0; round < 3; round++) {
    for (const one of devices) {
      expect((await one.sync())?.problems).toEqual([]);
    }
  }
};

/** Who only looked at a photo has none. */
const versionsOf = (edits: PhotoEdits | undefined) =>
  edits && !isUntouched(edits) ? edits.versions.map(({ id }) => id).sort() : [];

const names = ["a.jpg", "b.jpg", "b.arw"] as const;
const name = fc.constantFrom(...names);
const rating = fc.record({
  stars: fc.constantFrom<StarCount>(0, 1, 3, 5),
  flag: fc.constantFrom<Flag>("unmarked", "picked", "rejected"),
});
type Action =
  | {
      readonly kind: "draft" | "edit";
      readonly name: string;
      readonly value: number;
    }
  | { readonly kind: "rate"; readonly name: string; readonly rating: Rating }
  | { readonly kind: "remove"; readonly name: string }
  | { readonly kind: "sync" | "forget" };
const action: fc.Arbitrary<Action> = fc.oneof(
  fc.record({
    kind: fc.constantFrom("draft" as const, "edit" as const),
    ...{ name, value: fc.integer({ min: -4, max: 4 }) },
  }),
  fc.record({ kind: fc.constant("rate" as const), name, rating }),
  fc.record({ kind: fc.constant("remove" as const), name }),
  fc.record({ kind: fc.constant("sync" as const) }),
  fc.record({ kind: fc.constant("forget" as const) }),
);
const story = fc.array(fc.record({ who: fc.nat(2), what: action }), {
  maxLength: 14,
});

const run = async (one: Device, what: Action) => {
  switch (what.kind) {
    case "draft":
      return one.edit(what.name, what.value, "draft");
    case "edit":
      return one.edit(what.name, what.value);
    case "rate":
      return one.rate(what.name, what.rating);
    case "remove":
      return one.remove(what.name);
    case "forget":
      return one.forget();
    default:
      return void (await one.sync());
  }
};

const firstOf = (person: Device, base: string): string =>
  person
    .project()
    .photos.map(({ name }) => name)
    .find((name) => name.startsWith(base)) ?? "";

describe("syncRound", () => {
  it("has everyone end up with the same photos, edits and stars", async () => {
    await fc.assert(
      fc.asyncProperty(story, async (told) => {
        const box = await runPromise(makeMemory);
        const people = [device(box), device(box), device(box)];
        for (const name of names) people[0]!.add(name, `photo ${name}`);
        await settle(people);
        expect(people[2]!.names()).toEqual([...names].sort());

        for (const { who, what } of told) await run(people[who]!, what);
        await settle(people);

        const [first, ...others] = people as [Device, ...Device[]];
        for (const other of others) {
          expect(other.names()).toEqual(first.names());
          for (const name of first.names()) {
            const all = versionsOf(first.editsOf(name));
            expect(versionsOf(other.editsOf(name))).toEqual(all);
          }
        }
        for (const base of ["a", "b"]) {
          const one = first.names().find((name) => name.startsWith(base));
          if (one === undefined) continue;
          const said = people.map((person) =>
            person.ratingOf(firstOf(person, base)),
          );
          expect(
            new Set(said.map((rating) => JSON.stringify(rating))).size,
          ).toBe(1);
        }
      }),
      { numRuns: 60 },
    );
  });

  it("keeps a draft in the box, where no other device takes or fights it", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.option(fc.integer({ min: 1, max: 9 })), {
          ...{ minLength: 2, maxLength: 3 },
        }),
        async (values) => {
          const box = await runPromise(makeMemory);
          const people = values.map(() => device(box));
          people[0]!.add("a.jpg", "one");
          await settle(people);
          people[0]!.edit("a.jpg", 0.5);
          await settle(people);
          const before = versionsOf(people[0]!.editsOf("a.jpg"));
          for (const [at, value] of values.entries()) {
            if (value !== null) people[at]!.edit("a.jpg", value, "draft");
          }
          await settle(people);
          const files = () => runPromise(box.list(box.root));
          const there = await files();
          await settle(people);
          expect(await files()).toEqual(there);
          for (const [at, value] of values.entries()) {
            const edits = people[at]!.editsOf("a.jpg")!;
            expect(versionsOf(edits)).toEqual(before);
            expect(isSaved(edits)).toBe(value === null);
          }
          const tiff = there.find(({ name }) => name.endsWith(".tif"))!;
          const text = await (await runPromise(box.file(tiff.id))).text();
          const drafts = values.filter((value) => value !== null);
          // Of several, whoever was last.
          expect(
            drafts.length === 0 ||
              drafts.some(
                (value) =>
                  text.includes(`exposure&quot;:${value}`) ||
                  text.includes(`exposure":${value}`),
              ),
          ).toBe(true);
        },
      ),
      { numRuns: 15 },
    );
  });

  it("keeps two photos of one name, and what each looks like", async () => {
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 1, max: 4 }), async (value) => {
        const box = await runPromise(makeMemory);
        const [one, other] = [device(box), device(box)] as const;
        one.add("a.jpg", "one");
        other.add("a.jpg", "another");
        one.edit("a.jpg", value);
        await settle([one, other]);
        expect(one.names()).toHaveLength(2);
        expect(other.names()).toHaveLength(2);
        const edited = (who: Device) =>
          who
            .names()
            .filter((name) => versionsOf(who.editsOf(name)).length > 0);
        expect(edited(one)).toHaveLength(1);
        expect(edited(other)).toHaveLength(1);
        // For who added it, its own photo keeps its name.
        expect(edited(one)).toEqual(["a.jpg"]);
        expect(edited(other)).toEqual(["a (2).jpg"]);
      }),
      { numRuns: 5 },
    );
  });

  it("leaves the box alone for who may only look", async () => {
    await fc.assert(
      fc.asyncProperty(rating, name, async (rating, name) => {
        const box = await runPromise(makeMemory);
        const [owner, guest] = [device(box), device(box, false)] as const;
        for (const name of names) owner.add(name, `photo ${name}`);
        owner.edit("a.jpg", 1);
        await settle([owner, guest]);
        const before = await runPromise(box.list(box.root));
        guest.edit("b.jpg", 2);
        guest.rate("a.jpg", rating);
        guest.remove(name);
        guest.add("c.jpg", "mine");
        await settle([guest]);
        expect(await runPromise(box.list(box.root))).toEqual(before);
        // What they do stays with them, and goes on.
        expect(guest.names()).not.toContain(name);
        expect(guest.names()).toContain("c.jpg");
        expect(owner.names()).toEqual([...names].sort());
      }),
      { numRuns: 20 },
    );
  });

  it("does not take all photos away when the box is empty", async () => {
    const box = await runPromise(makeMemory);
    const owner = device(box);
    for (const name of names) owner.add(name, `photo ${name}`);
    await settle([owner]);
    for (const { id } of await runPromise(box.list(box.root))) {
      await runPromise(box.remove(id));
    }
    await settle([owner]);
    expect(owner.names()).toEqual([...names].sort());
    const again = await runPromise(box.list(box.root));
    expect(again.map(({ name }) => name).sort()).toEqual([...names].sort());
  });

  it("takes away the last photo too, where it was only in the box", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.shuffledSubarray([...names], { minLength: 1 }),
        async (added) => {
          const box = await runPromise(makeMemory);
          const [owner, guest] = [device(box), device(box)] as const;
          for (const name of added) owner.add(name, `photo ${name}`);
          await settle([owner, guest]);
          expect(guest.names()).toHaveLength(added.length);
          for (const name of added) owner.remove(name);
          await settle([owner, guest]);
          expect(owner.names()).toEqual([]);
          expect(guest.names()).toEqual([]);
          expect(await runPromise(box.list(box.root))).toEqual([]);
        },
      ),
      { numRuns: 7 },
    );
  });

  it("never touches what it does not know, nor takes it for a photo", async () => {
    const box = await runPromise(makeMemory);
    const contents = contentsOf(new Blob(["?"]));
    for (const name of [".hidden", "other.fade.tif", "a.jpg.fade.json"]) {
      await runPromise(box.create({ folder: box.root, name, ...contents }));
    }
    const owner = device(box);
    owner.add("a.jpg", "photo");
    await settle([owner]);
    expect(owner.names()).toEqual(["a.jpg"]);
    expect(await runPromise(box.list(box.root))).toHaveLength(4);
  });
});
