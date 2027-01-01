import type { BrowserContext } from "@playwright/test";

/** What the worker that draws finds of WebGPU, and of WebGL. */
const Lost = {
  webgpu: `Object.defineProperty(navigator, "gpu", { value: undefined });`,
  card: `if (navigator.gpu) navigator.gpu.requestAdapter = async () => null;`,
  webgl: `{
    const { getContext } = OffscreenCanvas.prototype;
    OffscreenCanvas.prototype.getContext = function (kind, options) {
      return kind === "webgl2" ? null : getContext.call(this, kind, options);
    };
  }`,
} as const;

const ImagesWorker = /images\.worker/;

/** Takes ways to draw from the worker, also where the browser has them. */
export const losing = (
  context: BrowserContext,
  lost: ReadonlyArray<keyof typeof Lost>,
) =>
  context.route(ImagesWorker, async (route) => {
    const response = await route.fetch();
    const before = lost.map((one) => Lost[one]).join("\n");
    await route.fulfill({
      response,
      body: `${before}\n${await response.text()}`,
    });
  });

/** A browser that can't draw a photo at all. */
export const withoutGpu = (context: BrowserContext) =>
  losing(context, ["webgpu", "webgl"]);
