import tgpu from "typegpu";
import { describe, expect, it } from "vitest";
import { intake } from "./passes/intake";
import { present } from "./passes/present";

/** What the engine draws is checked in a browser, by Fade's e2e tests. */
describe("engine", () => {
  it("has shaders that compile", () => {
    const wgsl = tgpu.resolve([intake, present]);
    expect(wgsl).toContain("fn intake");
    expect(wgsl).toContain("fn present");
    expect(wgsl).toContain("fn takenPointOf");
  });
});
