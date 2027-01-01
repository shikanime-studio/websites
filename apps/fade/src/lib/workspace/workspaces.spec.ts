import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { plugins } from "../plugins/plugins";
import { middleAt, Middles } from "./middle-address";
import {
  addressOf,
  editorAddress,
  hasSteps,
  isWorkspace,
  modulesOf,
  photosAddress,
  placeAt,
  projectIn,
  searchOf,
  workspaceOf,
  Workspaces,
} from "./workspaces";

describe("workspaces", () => {
  it("have every module once, in the order they run", () => {
    const placed = Workspaces.flatMap((one) => modulesOf(one, plugins));
    expect(new Set(placed)).toEqual(new Set(plugins));
    expect(placed).toHaveLength(plugins.length);
    for (const workspace of Workspaces) {
      const order = modulesOf(workspace, plugins).map((one) =>
        plugins.indexOf(one),
      );
      expect(order).toEqual([...order].sort((a, b) => a - b));
    }
  });

  it("show the steps wherever a step has settings of its own", () => {
    for (const plugin of plugins) {
      const isWhole = plugin.kind === "frame" || plugin.kind === "lens";
      expect(hasSteps(workspaceOf(plugin))).toBe(!isWhole);
    }
  });
});

describe("placeAt", () => {
  const ids = fc.uniqueArray(
    fc.string().filter((id) => !isWorkspace(id)),
    { maxLength: 4 },
  );
  const placesOf = (added: readonly string[]) =>
    ["edit", ...added].map((id) => ({ id }));

  it("leads to each place by its own address", async () => {
    await fc.assert(
      fc.property(ids, (added) => {
        const places = placesOf(added);
        for (const { id } of places)
          expect(placeAt(addressOf(id), places)).toBe(id);
      }),
    );
  });

  it("leads to the place of all workspaces, if to no other", async () => {
    const any = fc.option(
      fc.oneof(fc.string(), fc.constantFrom(...Workspaces)),
      {
        nil: undefined,
      },
    );
    await fc.assert(
      fc.property(ids, any, (added, address) => {
        const place = placeAt(address, placesOf(added));
        if (address === undefined || !added.includes(address))
          expect(place).toBe("edit");
      }),
    );
  });

  it("is kept to by the links to other pages, whatever it is called", async () => {
    await fc.assert(
      fc.property(fc.string({ minLength: 1 }), (address) => {
        const search = new URLSearchParams(searchOf(address));
        expect([...search]).toEqual([["workspace", address]]);
      }),
    );
  });
});

describe("the address of a project", () => {
  // The browser reads these two as steps, and an id is never one.
  const id = fc
    .string({ minLength: 1, unit: "grapheme" })
    .filter((text) => text !== "." && text !== "..");

  it("leads to that project, in any of its places", async () => {
    await fc.assert(
      fc.property(
        id,
        fc.option(fc.string(), { nil: undefined }),
        (id, place) => {
          const { pathname, searchParams } = new URL(
            editorAddress(id, place),
            "https://example.com",
          );
          expect(projectIn(pathname)).toBe(id);
          expect(searchParams.get("workspace")).toBe(place || null);
        },
      ),
    );
  });

  it("says what the middle shows, and nothing where that is usual", async () => {
    const middle = fc.constantFrom(...Middles);
    const workspace = fc.option(fc.constantFrom(...Workspaces), {
      nil: undefined,
    });
    await fc.assert(
      fc.property(id, workspace, middle, (id, workspace, middle) => {
        const { pathname, searchParams } = new URL(
          photosAddress(id, workspace, middle),
          "https://example.com",
        );
        const said = Middles.find((one) => one === searchParams.get("photos"));
        expect(projectIn(pathname)).toBe(id);
        expect(searchParams.get("workspace")).toBe(workspace ?? null);
        expect(middleAt(workspace, said)).toBe(middle);
        expect(said === undefined).toBe(
          middleAt(workspace, undefined) === middle,
        );
      }),
    );
  });

  it("is of no project for any other page", async () => {
    await fc.assert(
      fc.property(fc.webPath(), (path) => {
        fc.pre(!path.startsWith("/project/"));
        expect(projectIn(path)).toBeUndefined();
      }),
    );
    expect(projectIn(editorAddress(undefined))).toBeUndefined();
    expect(projectIn("/project/%")).toBeUndefined();
  });
});
