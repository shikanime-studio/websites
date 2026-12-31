import type { Space } from "@shikanime-studio/design/tiles/grid";
import type { Look } from "@shikanime-studio/design/tiles/grid-boxes";
import { frontOf } from "@shikanime-studio/design/tiles/grid";
import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { afterEach, describe, expect, it } from "vitest";
import { placedAtom } from "../workspace/panel-atoms";
import { shownToolAtom, workspaceAtom } from "../workspace/workspace-atoms";
import { Workspaces } from "../workspace/workspaces";
import { shownScopesAtom } from "./scope-atoms";
import { ScopeIds } from "./scopes";

afterEach(() => localStorage.clear());

const box = { left: 0, top: 0, width: 1, height: 1 };
const id = fc.constantFrom<string[]>(...ScopeIds, "tools", "photos");
const spaces = fc.array(
  fc.record({
    space: fc.record({
      _tag: fc.constant("space"),
      panels: fc.uniqueArray(id, { minLength: 1 }),
      front: id,
    }) satisfies fc.Arbitrary<Space>,
    box: fc.constant(box),
    look: fc.constantFrom<Look[]>("open", "bar", "strip"),
  }),
);

describe("shownScopesAtom", () => {
  it("has the scopes in front of what is open, and no others", async () => {
    await fc.assert(
      fc.property(spaces, (placed) => {
        const registry = makeRegistry();
        registry.set(placedAtom, { photo: box, spaces: placed, edges: [] });
        const open = placed
          .filter(({ look }) => look === "open")
          .map(({ space }) => frontOf(space));
        expect(registry.get(shownScopesAtom)).toEqual(
          ScopeIds.filter((scope) => open.includes(scope)),
        );
      }),
    );
  });

  it("has the tool that a phone shows, while Color is open", async () => {
    const workspace = fc.constantFrom(...Workspaces, undefined);
    await fc.assert(
      fc.property(id, workspace, (tool, open) => {
        const registry = makeRegistry();
        registry.set(shownToolAtom, { workspace: "color", tool });
        registry.set(workspaceAtom, open);
        expect(registry.get(shownScopesAtom)).toEqual(
          ScopeIds.filter((scope) => scope === tool && open === "color"),
        );
      }),
    );
  });
});
