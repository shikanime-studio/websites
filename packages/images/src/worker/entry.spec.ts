import type { ImageWorkerResponse } from "./protocol";
import { describe, expect, it, vi } from "vitest";
import { serveImageWorker } from "./entry";

const bitmap = { close: () => {} } as ImageBitmap;

vi.mock("./darkroom", () => ({
  createDarkroom: () => ({
    load: async () => null,
    render: async (photo: number) => {
      if (photo !== 1) throw new Error("This photo is not open");
      return { bitmap };
    },
  }),
}));

/** Serve a scope, and post one message to it. */
function ask(request: unknown) {
  return new Promise<{ response: ImageWorkerResponse; moved: unknown }>(
    (resolve) => {
      let listener: (event: MessageEvent) => void = () => {};
      serveImageWorker({
        postMessage: (response, moved) =>
          resolve({ response: response as ImageWorkerResponse, moved }),
        addEventListener: (_type, added) => {
          listener = added;
        },
      });
      listener(new MessageEvent("message", { data: request }));
    },
  );
}

const render = (id: number, photo: number) => ({
  id,
  kind: "render",
  input: { photo, overlays: [], options: { longEdge: 10 } },
});

describe("serveImageWorker", () => {
  it("answers with the id it was asked with, and moves a frame", async () => {
    const { response, moved } = await ask(render(7, 1));
    expect(response).toMatchObject({ id: 7, kind: "render", ok: true });
    expect(moved).toEqual([bitmap]);
  });

  it("moves nothing else", async () => {
    const input = { file: new File([], "a.jpg"), mimeType: "image/jpeg" };
    const { response, moved } = await ask({ id: 8, kind: "load", input });
    expect(response).toEqual({ id: 8, kind: "load", ok: true, output: null });
    expect(moved).toEqual([]);
  });

  it("answers a failure with its reason", async () => {
    expect((await ask(render(9, 2))).response).toEqual({
      ...{ id: 9, kind: "render", ok: false },
      error: "This photo is not open",
    });
    const { response } = await ask({ id: 10, kind: "nonsense" });
    expect(response).toMatchObject({
      ...{ id: 10, ok: false },
      error: "Invalid image worker request",
    });
  });
});
