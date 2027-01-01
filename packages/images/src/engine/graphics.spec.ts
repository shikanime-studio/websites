import { Effect } from "effect";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NoGpu } from "../errors";
import { requestGraphics } from "./graphics";

afterEach(() => void vi.unstubAllGlobals());

const failure = () =>
  requestGraphics.pipe(Effect.flip, Effect.scoped, Effect.runPromise);

/** That WebGL then draws is checked in a browser, by Fade's e2e tests. */
describe("requestGraphics", () => {
  it("finds nothing where there is no GPU", async () => {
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
