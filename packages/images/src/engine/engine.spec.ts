import { Effect } from "effect";
import tgpu from "typegpu";
import { describe, expect, it } from "vitest";
import { intake, present, requestRenderDevice } from "./engine";

/** What the engine draws is checked in a browser, by Fade's e2e tests. */
describe("engine", () => {
  it("has shaders that compile", () => {
    const wgsl = tgpu.resolve([intake, present]);
    expect(wgsl).toContain("fn intake");
    expect(wgsl).toContain("fn present");
  });

  it("has no device where there is no GPU", async () => {
    const error = await requestRenderDevice.pipe(
      Effect.flip,
      Effect.scoped,
      Effect.runPromise,
    );
    expect(error._tag).toBe("NoGpu");
  });
});
