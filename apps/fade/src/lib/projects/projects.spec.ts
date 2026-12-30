// @vitest-environment node
import type { NewPhoto, Project, Source, Stamp } from "./projects";
import { Option } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { baseName } from "../photos/fs";
import {
  addPhotos,
  countPhotos,
  createProject,
  destinationsOf,
  isUnopened,
  keptOf,
  markSent,
  projectForLink,
  projectFrom,
  projectKey,
  removePhotos,
  renameProject,
  sharedProjectOf,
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
    fc.constantFrom(".jpg", ".raf", ".xmp", ""),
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
  const taking = fc.record({
    link: fc.constantFrom("one", "two", "three"),
    shared: fc.option(fc.constantFrom("p", "q")),
  });

  it("go in one project for each shared one, and never twice", async () => {
    await fc.assert(
      fc.property(fc.array(taking), (steps) => {
        const stamp = counter();
        let projects: readonly Project[] = [];
        const taken = new Set<string>();
        for (const step of steps) {
          const found = projectForLink(projects, step);
          const { link, shared } = step;
          const isThere =
            shared === null
              ? [...taken].some((one) => one.startsWith(`${link}/`))
              : taken.has(`${link}/${shared}`);
          expect(found?.isTaken ?? false).toBe(isThere);
          if (isThere) continue;
          taken.add(`${link}/${shared}`);
          const before = found?.project ?? createProject(link, stamp);
          const after = withLink(before, step);
          expect(Option.getOrThrow(projectFrom(after))).toEqual(after);
          projects = [after, ...projects.filter(({ id }) => id !== after.id)];
        }
        const known = projects.flatMap(({ shared }) => shared ?? []);
        expect(new Set(known).size).toBe(known.length);
        for (const project of projects) {
          expect(sharedProjectOf(project, [])).toBe(project.shared ?? null);
        }
      }),
    );
  });
});

describe("where finished photos go", () => {
  const shared = fc.option(fc.constantFrom("p", "q"), { nil: undefined });
  const made = fc
    .array(fc.tuple(shared, fc.integer({ min: 1, max: 3 })), { maxLength: 5 })
    .map((parts) => {
      const stamp = counter();
      return parts.reduce(
        (project, [shared, count], index) => {
          const id = `s${index}`;
          const kept =
            shared === undefined
              ? "browser"
              : { drive: "root", kind: "studio" as const, shared, name: id };
          const files = Array.from({ length: count }, (_, at) => ({
            ...{ file: `${id}/${at}`, fileName: `${id} ${at}.jpg`, size: 1 },
          }));
          return addPhotos(project, sourceOf(id, id, kept), files, stamp);
        },
        createProject("p", stamp),
      );
    });
  const sharedOf = (project: Project, source: string) => {
    const kept = keptOf(project.sources.find(({ id }) => id === source)!);
    return kept && kept !== "browser" && "shared" in kept
      ? kept.shared
      : undefined;
  };

  it("is where they are from, or the only shared project there is", async () => {
    await fc.assert(
      fc.property(made, (project) => {
        const to = destinationsOf(project);
        const all = new Set(
          project.sources.flatMap(({ id }) => sharedOf(project, id) ?? []),
        );
        for (const { id, source } of project.photos) {
          const [only] = all;
          const wanted =
            sharedOf(project, source) ?? (all.size === 1 ? only : undefined);
          expect(to.get(id)?.shared).toBe(wanted);
        }
      }),
    );
  });

  it("is one for several photos only when each of them goes there", async () => {
    await fc.assert(
      fc.property(made, fc.array(fc.nat()), (project, picks) => {
        const { photos } = project;
        const some = photos.filter((_, at) => picks.includes(at));
        const to = destinationsOf(project);
        const all = some.map(({ id }) => to.get(id)?.shared);
        const wanted =
          all[0] !== undefined && all.every((one) => one === all[0])
            ? all[0]
            : null;
        const ids = some.map(({ id }) => id);
        expect(sharedProjectOf(project, ids)).toBe(wanted);
      }),
    );
  });

  it("is remembered for each type, and forgotten for another project", async () => {
    const send = fc.record({
      to: fc.constantFrom("p", "q"),
      type: fc.constantFrom("image/jpeg", "image/png"),
      file: fc.string(),
    });
    await fc.assert(
      fc.property(made, fc.array(send), fc.nat(), (project, sends, at) => {
        const photo = project.photos[at % Math.max(1, project.photos.length)];
        if (!photo) return;
        const after = sends.reduce(
          (before, { to, type, file }) =>
            markSent(before, photo.id, {
              ...{ to, at: 1, drawn: [], files: { [type]: file } },
            }),
          project,
        );
        expect(Option.getOrThrow(projectFrom(after))).toEqual(after);
        const others = (one: Project) =>
          one.photos.filter(({ id }) => id !== photo.id);
        expect(others(after)).toEqual(others(project));
        const last = sends.at(-1);
        const since = sends.slice(
          sends.map(({ to }) => to === last?.to).lastIndexOf(false) + 1,
        );
        const files = Object.fromEntries(
          since.map(({ type, file }) => [type, file]),
        );
        const sent = after.photos.find(({ id }) => id === photo.id)?.sent;
        expect(sent?.files).toEqual(last ? files : undefined);
      }),
    );
  });
});
