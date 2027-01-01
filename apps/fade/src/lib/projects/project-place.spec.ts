// @vitest-environment node
import type { NewPhoto } from "./projects";
import { contentsOf } from "@shikanime-studio/vfs";
import { Effect, Option } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { memoryPlace } from "../../testings/place";
import { baseName, scanPlace } from "../photos/fs";
import { makeProjectPlace } from "./project-place";
import { addPhotos, createProject, projectKey, sourceOf } from "./projects";

const { runPromise } = Effect;
const stamp = { id: () => crypto.randomUUID(), now: () => 1 };

const names = fc.uniqueArray(fc.constantFrom("a.jpg", "a.raf", "b.jpg", "c"), {
  minLength: 1,
});
/** What is in each folder, and whether that can be read later. */
const folders = fc.array(fc.record({ names, isThere: fc.boolean() }), {
  minLength: 1,
  maxLength: 4,
});

async function setUp(
  given: ReadonlyArray<{ names: readonly string[]; isThere: boolean }>,
) {
  let project = createProject("p", stamp);
  const files = new Map();
  const texts = new Map<string, string>();
  for (const [index, { names, isThere }] of given.entries()) {
    const { vfs } = await memoryPlace(
      names.map((name) => [name, `${index} ${name}`]),
    );
    const entries = await runPromise(vfs.list(vfs.root));
    const source = sourceOf(`s${index}`, "s", "browser");
    const photos = entries.map(({ id, name }): NewPhoto => ({
      file: id,
      fileName: name,
      size: 1,
    }));
    project = addPhotos(project, source, photos, stamp);
    if (!isThere) continue;
    files.set(source.id, vfs);
    for (const { id, source: from, fileName } of project.photos) {
      if (from === source.id) texts.set(id, `${index} ${fileName}`);
    }
  }
  return { place: makeProjectPlace(project, files), project, files, texts };
}

describe("the place of a project", () => {
  it("has every photo that can be read, and no other", async () => {
    await fc.assert(
      fc.asyncProperty(folders, async (given) => {
        const { place, texts } = await setUp(given);
        const { vfs } = place;
        const entries = await runPromise(vfs.list(vfs.root));
        const found = await Promise.all(
          entries.map(async ({ id, name }) => {
            const file = await runPromise(vfs.file(id));
            expect(file.name).toBe(name);
            return [id, await file.text()] as const;
          }),
        );
        expect(new Map(found)).toEqual(texts);
        expect(new Set(entries.map(({ name }) => name)).size).toBe(
          entries.length,
        );
      }),
    );
  });

  it("says which sources are away, and which lost photos", async () => {
    await fc.assert(
      fc.asyncProperty(folders, fc.nat(), async (given, pick) => {
        const { place, project, files } = await setUp(given);
        const gone = project.photos[pick % project.photos.length]!;
        const from = files.get(gone.source);
        if (from) await runPromise(from.remove(gone.file));
        await runPromise(place.vfs.list(place.vfs.root));
        expect(
          place.sources().map(({ reach, missing }) => ({ reach, missing })),
        ).toEqual(
          given.map(({ isThere }, index) => ({
            reach: isThere ? "here" : "away",
            missing: isThere && gone.source === `s${index}` ? 1 : 0,
          })),
        );
      }),
    );
  });

  it("also has the TIFFs that came later, beside their photos", async () => {
    await fc.assert(
      fc.property(folders, fc.nat(), fc.string(), async (given, pick, text) => {
        const { place, project, files } = await setUp(given);
        const photo = project.photos[pick % project.photos.length]!;
        const from = files.get(photo.source);
        fc.pre(from !== undefined);
        const contents = contentsOf(new Blob([text]));
        for (const name of [
          `${baseName(photo.fileName)}.fade.tif`,
          "other.fade.tif",
        ]) {
          await runPromise(
            from.create({ folder: from.root, name, ...contents }),
          );
        }
        const items = await runPromise(scanPlace(place.vfs, place));
        const all = items.flatMap((item) => [item, ...item.sidecars]);
        const late = all.filter(({ name }) => name.endsWith(".fade.tif"));
        expect(late.map(({ name }) => name)).toEqual([
          `${baseName(photo.name)}.fade.tif`,
        ]);
        expect(await (await runPromise(late[0]!.read)).text()).toBe(text);
        expect(all).toHaveLength(
          project.photos.filter(({ source }) => files.has(source)).length + 1,
        );
        for (const { reach, missing } of place.sources()) {
          expect(reach === "here" ? missing : 0).toBe(0);
        }
      }),
    );
  });

  it("keeps the edits under the project, not under the file", async () => {
    await fc.assert(
      fc.asyncProperty(folders, async (given) => {
        const { place, project } = await setUp(given);
        const items = await runPromise(scanPlace(place.vfs, place));
        for (const { id, key } of items) {
          expect(key).toBe(projectKey(project.id, id));
        }
      }),
    );
  });

  it("changes nothing where the photos are", async () => {
    const { place, project } = await setUp([
      { names: ["a.jpg"], isThere: true },
    ]);
    const { id } = project.photos[0]!;
    const refused = await runPromise(Effect.option(place.vfs.remove(id)));
    expect(Option.isNone(refused)).toBe(true);
    expect(await runPromise(place.vfs.list(place.vfs.root))).toHaveLength(1);
  });
});
