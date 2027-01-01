import { make as makeRegistry } from "effect/reactivity/AtomRegistry";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  isCroppingAtom,
  isReshapingAtom,
  isRetouchingAtom,
} from "../edits/edits-atoms";
import { switchPluginAtom } from "../plugins/switch-atoms";
import {
  frameToolAtom,
  FrameToolSchema,
  workspaceAtom,
} from "./workspace-atoms";
import { Workspaces } from "./workspaces";

const tool = fc.constantFrom(...FrameToolSchema.literals, null);
const from = fc.constantFrom("frame", "retouch", "edit");
const workspace = fc.constantFrom(undefined, "edit", ...Workspaces);

describe("frameToolAtom", () => {
  it("holds one tool, and does what that one is for only while that is the one", async () => {
    await fc.assert(
      fc.property(fc.array(tool, { minLength: 1 }), (taken) => {
        const registry = makeRegistry();
        for (const one of taken) registry.set(frameToolAtom, one);
        const last = taken.at(-1)!;
        expect(registry.get(frameToolAtom)).toBe(last);
        expect(registry.get(isCroppingAtom)).toBe(last === "crop");
        expect(registry.get(isRetouchingAtom)).toBe(last === "heal");
        expect(registry.get(isReshapingAtom)).toBe(last === "reshape");
      }),
    );
  });
});

describe("the crop while its plugin is off", () => {
  it("cannot be held, and is put down when that happens", async () => {
    await fc.assert(
      fc.property(tool, tool, (before, after) => {
        localStorage.clear();
        const registry = makeRegistry();
        registry.set(switchPluginAtom, { id: "crop", isOn: true });
        registry.set(frameToolAtom, before);
        registry.set(switchPluginAtom, { id: "crop", isOn: false });
        const kept = before === "crop" ? null : before;
        expect(registry.get(frameToolAtom)).toBe(kept);
        registry.set(frameToolAtom, after);
        expect(registry.get(frameToolAtom)).toBe(
          after === "crop" ? null : after,
        );
        registry.set(switchPluginAtom, { id: "crop", isOn: true });
      }),
    );
  });
});

describe("workspaceAtom", () => {
  it("puts the tools of Crop and Repair away everywhere else", async () => {
    await fc.assert(
      fc.property(from, tool, workspace, (from, taken, next) => {
        const registry = makeRegistry();
        registry.set(workspaceAtom, from);
        registry.set(frameToolAtom, taken);
        registry.set(workspaceAtom, next);
        expect(registry.get(workspaceAtom)).toBe(next);
        expect(registry.get(frameToolAtom)).toBe(
          ["frame", "retouch", "edit"].includes(next ?? "") ? taken : null,
        );
      }),
    );
  });
});
