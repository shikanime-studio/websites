// @vitest-environment node
import type { NewPhoto, Project, Source, Stamp } from "./projects";
import { Option } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { baseName } from "../photos/fs";
import { BoxKind } from "./place";
import {
  addPhotos,
  countPhotos,
  createProject,
  isFormer,
  isUnopened,
  keptOf,
  projectForLink,
  projectFrom,
  projectKey,
  removePhotos,
  renameProject,
  sourceOf,
  withLink,
} from "./projects";

const counter = (): Stamp => {
  let count = 0;
  return { id: () => `id${++count}`, now: () => ++count };
};
const from = (id: string): Source => sourceOf(id, id, "browser");

/** Names that collide often, also with those that are made to avoid that. */
const fileName = fc
  .tuple(
    fc.constantFrom("a", "a (2)", "a (3)", "b", "b.c"),
    fc.constantFrom(".jpg", ".raf", ".fade.tif", ""),
  )
  .map((parts) => parts.join(""));
const file = fileName.map((name): NewPhoto => ({
  file: `/${name}`,
  fileName: name,
  size: 1,
}));
const step = fc.oneof(
  fc.record({
    source: fc.constantFrom("one", "two", "three"),
    files: fc.array(file, { maxLength: 6 }),
  }),
  fc.record({ remove: fc.nat() }),
);
const steps = fc.array(step, { maxLength: 10 });

type Move =
  | { readonly source: string; readonly files: readonly NewPhoto[] }
  | { readonly remove: number };

function play(moves: readonly Move[]) {
  const stamp = counter();
  const states: Project[] = [createProject("p", stamp)];
  for (const move of moves) {
    const project = states.at(-1)!;
    if ("files" in move) {
      states.push(addPhotos(project, from(move.source), move.files, stamp));
      continue;
    }
    const { photos } = project;
    const gone = photos[move.remove % Math.max(1, photos.length)];
    states.push(removePhotos(project, new Set(gone ? [gone.id] : [])));
  }
  return states;
}

describe("the photos of a project", () => {
  it("can always be stored and read again, whatever was done", async () => {
    await fc.assert(
      fc.property(steps, (moves) => {
        for (const project of play(moves)) {
          expect(Option.getOrThrow(projectFrom(project))).toEqual(project);
        }
      }),
    );
  });

  it("go together exactly when they did where they come from", async () => {
    await fc.assert(
      fc.property(steps, (moves) => {
        const { photos } = play(moves).at(-1)!;
        for (const one of photos) {
          for (const other of photos) {
            const didBefore =
              one.source === other.source &&
              baseName(one.fileName) === baseName(other.fileName);
            expect(baseName(one.name) === baseName(other.name)).toBe(didBefore);
          }
        }
      }),
    );
  });

  it("keep their ids and names when others come, so their edits stay", async () => {
    await fc.assert(
      fc.property(steps, (moves) => {
        const states = play(moves);
        for (const [index, { photos }] of states.entries()) {
          const next = states[index + 1]?.photos;
          if (!next || next.length < photos.length) continue;
          expect(next.slice(0, photos.length)).toEqual(photos);
        }
      }),
    );
  });

  it("are there once, however often they are added", async () => {
    await fc.assert(
      fc.property(fc.array(file), (files) => {
        const stamp = counter();
        const add = (project: Project) =>
          addPhotos(project, from("one"), files, stamp);
        const once = add(createProject("p", stamp));
        expect(add(once)).toEqual(once);
        expect(once.photos.map(({ fileName }) => fileName)).toEqual([
          ...new Set(files.map(({ fileName }) => fileName)),
        ]);
        expect(countPhotos(once.photos)).toBeLessThanOrEqual(
          once.photos.length,
        );
      }),
    );
  });

  it("leave no source behind that has none", async () => {
    await fc.assert(
      fc.property(steps, (moves) => {
        const { photos, sources } = play(moves).at(-1)!;
        expect(sources.map(({ id }) => id).sort()).toEqual(
          [...new Set(photos.map(({ source }) => source))].sort(),
        );
      }),
    );
  });
});

describe("a project of another Fade", () => {
  it("keeps what this one does not know, when it is changed here", async () => {
    await fc.assert(
      fc.property(steps, fc.jsonValue(), (moves, data) => {
        const stamp = counter();
        const made = play(moves).at(-1)!;
        const project = {
          ...made,
          plugin: data,
          sources: made.sources.map((one) => ({
            ...{ ...one, kind: "plugin.disk", data },
          })),
          photos: made.photos.map((photo) => ({ ...photo, stars: data })),
        };
        const read = Option.getOrThrow(projectFrom(project));
        const files = [{ file: "/new", fileName: "new.jpg", size: 1 }];
        const after = addPhotos(read, from("else"), files, stamp);
        expect(after).toMatchObject({ plugin: data });
        expect(after.sources.slice(0, -1)).toEqual(project.sources);
        expect(after.photos.slice(0, -1)).toEqual(project.photos);
        expect(project.sources.map(keptOf).every((one) => one === null)).toBe(
          true,
        );
      }),
    );
  });

  it("is left alone when its format is newer", () => {
    const project = createProject("p", counter());
    expect(Option.isNone(projectFrom({ ...project, format: 2 }))).toBe(true);
  });
});

describe("a project", () => {
  it("always has a name", async () => {
    await fc.assert(
      fc.property(fc.string(), fc.string(), (name, next) => {
        const project = createProject(name, counter());
        expect(project.name.trim()).not.toBe("");
        expect(renameProject(project, next).name.trim()).not.toBe("");
      }),
    );
  });

  it("is new until it is opened", async () => {
    await fc.assert(
      fc.property(steps, fc.nat(), (moves, openedAt) => {
        for (const project of play(moves)) {
          expect(isUnopened(project)).toBe(true);
          const opened = { ...project, openedAt };
          expect(isUnopened(opened)).toBe(false);
        }
      }),
    );
  });

  it("of an older Fade is not called new", () => {
    const { openedAt: _, ...old } = createProject("p", counter());
    expect(isUnopened(Option.getOrThrow(projectFrom(old)))).toBe(false);
  });

  it("has edits of its own: no two photos share a key", async () => {
    await fc.assert(
      fc.property(
        fc.tuple(fc.string(), fc.string()),
        fc.tuple(fc.string(), fc.string()),
        (one, other) => {
          expect(projectKey(...one) === projectKey(...other)).toBe(
            one[0] === other[0] && one[1] === other[1],
          );
        },
      ),
    );
  });
});

describe("the photos of links", () => {
  it("go in one project for each link, and never twice", async () => {
    await fc.assert(
      fc.property(fc.array(fc.constantFrom("a", "b", "c")), (links) => {
        const stamp = counter();
        const projects = new Map<string, Project>();
        for (const link of links) {
          const found = projectForLink([...projects.values()], link);
          expect(found).toBe(projects.get(link) ?? null);
          const project = withLink(found ?? createProject(link, stamp), link);
          expect(Option.getOrThrow(projectFrom(project))).toEqual(project);
          projects.set(link, project);
        }
      }),
    );
  });
});

describe("a source in the drive that Transfert had", () => {
  const folder = { drive: "root", name: "shoot" };
  const source = (kind: string, data: unknown) => ({
    ...{ id: "one", name: "shoot", kind, data },
  });

  it("is told from every other one", async () => {
    await fc.assert(
      fc.property(fc.string(), fc.string(), (shared, kind) => {
        expect(isFormer(source("shared", { ...folder, shared }))).toBe(true);
        expect(isFormer(source("drive", folder))).toBe(true);
        expect(isFormer(source("drive", { ...folder, kind }))).toBe(
          kind === "studio",
        );
        expect(isFormer(sourceOf("one", "Photos", "browser"))).toBe(false);
        const box = { ...folder, kind: BoxKind, shared };
        expect(isFormer(sourceOf("one", "Boites", box))).toBe(false);
      }),
    );
  });
});
