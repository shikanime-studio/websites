import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { isCroppingAtom, isRetouchingAtom } from "./edits-atoms";
import { frameToolAtom, workspaceAtom } from "./workspace-atoms";
import { Workspaces } from "./workspaces";

const tool = fc.constantFrom("crop", "heal", null);
const workspace = fc.constantFrom(undefined, ...Workspaces);

describe("frameToolAtom", () => {
  it("holds one tool, and crops or heals only while that is the one", async () => {
    await fc.assert(
      fc.property(fc.array(tool, { minLength: 1 }), (taken) => {
        const registry = makeRegistry();
        for (const one of taken) registry.set(frameToolAtom, one);
        const last = taken.at(-1)!;
        expect(registry.get(frameToolAtom)).toBe(last);
        expect(registry.get(isCroppingAtom)).toBe(last === "crop");
        expect(registry.get(isRetouchingAtom)).toBe(last === "heal");
      }),
    );
  });
});

describe("workspaceAtom", () => {
  it("puts the tools of Frame away everywhere else", async () => {
    await fc.assert(
      fc.property(tool, workspace, (taken, next) => {
        const registry = makeRegistry();
        registry.set(workspaceAtom, "frame");
        registry.set(frameToolAtom, taken);
        registry.set(workspaceAtom, next);
        expect(registry.get(workspaceAtom)).toBe(next);
        expect(registry.get(frameToolAtom)).toBe(
          next === "frame" ? taken : null,
        );
      }),
    );
  });
});
