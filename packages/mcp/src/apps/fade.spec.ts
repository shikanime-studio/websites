import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { instructionsFor, toolNames } from "./fade";

const offered = fc.uniqueArray(fc.constantFrom(...toolNames));
const prefix = fc.stringMatching(/^[a-z]{1,8}_$/);

describe("what an assistant is told of Fade", () => {
  it("speaks of no tool that it doesn't have", () =>
    fc.assert(
      fc.property(offered, (tools) => {
        const told = instructionsFor(tools);
        for (const tool of toolNames) {
          if (!tools.includes(tool)) expect(told).not.toContain(tool);
        }
      }),
    ));

  it("says what the tools are called there", () =>
    fc.assert(
      fc.property(prefix, (before) => {
        const told = instructionsFor(toolNames, (tool) => `${before}${tool}`);
        for (const tool of ["get_photo", "edit_photo", "view_photo"]) {
          expect(told).toContain(`${before}${tool}`);
          expect(told.replaceAll(`${before}${tool}`, "")).not.toContain(tool);
        }
      }),
    ));
});
