import type { ProjectWithPeople } from "@shikanime-studio/fade-sdk/project";
import type { Project } from "./projects";
import { DeviceIdSchema } from "@shikanime-studio/vfs/device";
import { Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { boxIdOf } from "../box/box-files";
import { kindOfDevice } from "../devices/device-drive";
import { entriesOf, projectFromBox, whereIs } from "./project-entries";
import { createProject, projectFrom, sourceOf } from "./projects";

const stamp = { id: () => "own", now: () => 1 };
const id = fc.constantFrom("a", "b", "c", "d", "e");
const local = fc
  .record({ id, shared: fc.option(id, { nil: undefined }) })
  .map(({ id, shared }): Project => ({
    ...{ ...createProject(`here ${id}`, stamp), id },
    ...(shared !== undefined && { shared }),
  }));
const locals = fc.uniqueArray(local, { selector: boxIdOf });
const online = id.map((id): ProjectWithPeople => ({
  ...{ id, name: `there ${id}`, role: "owner" },
  ...{ owner: { id: "me", name: "Me" }, people: [] },
}));
const onlines = fc.uniqueArray(online, { selector: ({ id }) => id });

describe("the projects of a person", () => {
  it("has each once, wherever it is, by the name that all of them see", async () => {
    await fc.assert(
      fc.property(locals, onlines, (locals, onlines) => {
        const entries = entriesOf(locals, onlines);
        const boxes = entries.map(({ local, online }) =>
          local ? boxIdOf(local) : online?.id,
        );
        const all = [...locals.map(boxIdOf), ...onlines.map(({ id }) => id)];
        expect(new Set(boxes).size).toBe(entries.length);
        expect(new Set(boxes)).toEqual(new Set(all));
        // Those of this device keep their order.
        expect(entries.flatMap(({ local }) => local ?? [])).toEqual(locals);
        for (const { name, local, online } of entries) {
          expect(name).toBe(online?.name ?? local?.name);
        }
      }),
    );
  });

  it("has one of the server on a new device, as the same project", async () => {
    await fc.assert(
      fc.property(online, (online) => {
        const project = projectFromBox(online, stamp);
        expect(projectFrom(project)._tag).toBe("Some");
        expect(entriesOf([project], [online])).toHaveLength(1);
        expect(whereIs({ local: project })).toBe("synced");
      }),
    );
  });
});

describe("where the photos of a project are", () => {
  const device = Schema.decodeUnknownSync(DeviceIdSchema)(
    "00000000-0000-4000-8000-000000000000",
  );
  const from = {
    here: sourceOf("1", "copies", "browser"),
    drive: sourceOf("2", "folder", {
      ...{ kind: "boites", drive: "x", name: "folder" },
    }),
    device: sourceOf("3", "folder", {
      ...{ kind: kindOfDevice(device), drive: "x", name: "folder" },
    }),
  };

  it("is elsewhere only when all of them are", async () => {
    const place = fc.constantFrom("here", "drive", "device");
    await fc.assert(
      fc.property(fc.array(place, { minLength: 1 }), (places) => {
        const project = createProject("p", stamp);
        const sources = places.map((place) => from[place]);
        const [first] = places;
        const isOne = places.every((place) => place === first);
        expect(whereIs({ local: { ...project, sources } })).toBe(
          isOne ? first : "here",
        );
      }),
    );
  });
});
