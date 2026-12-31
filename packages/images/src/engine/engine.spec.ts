import { Effect } from "effect";
import tgpu from "typegpu";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NoGpu } from "../errors";
import { requestRenderDevice } from "./engine";
import { intake } from "./passes/intake";
import { present } from "./passes/present";

afterEach(() => void vi.unstubAllGlobals());

const failure = () =>
  requestRenderDevice.pipe(Effect.flip, Effect.scoped, Effect.runPromise);

/** What the engine draws is checked in a browser, by Fade's e2e tests. */
describe("engine", () => {
  it("has shaders that compile", () => {
    const wgsl = tgpu.resolve([intake, present]);
    expect(wgsl).toContain("fn intake");
    expect(wgsl).toContain("fn present");
    expect(wgsl).toContain("fn takenPointOf");
  });

  it("has no device where there is no GPU", async () => {
    expect(await failure()).toEqual(new NoGpu());
  });

  it("tells a browser that refuses the graphics card from one without WebGPU", async () => {
    const refusals = [
      async () => null,
      () => Promise.reject(new Error("blocked")),
      async () => ({
        limits: {},
        requestDevice: () => Promise.reject(new Error("lost")),
      }),
    ];
    for (const requestAdapter of refusals) {
      vi.stubGlobal("navigator", { gpu: { requestAdapter } });
      expect(await failure()).toEqual(new NoGpu({ isRefused: true }));
    }
  });
});
