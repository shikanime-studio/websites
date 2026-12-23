import { describe, expect, it, vi } from "vitest";
import { handleImageRequest } from "./handler";
import { createPhotoEngine, latestOnly } from "./photo-engine";

describe("latestOnly", () => {
  it("draws the first and the newest, and drops those between", async () => {
    const releases: Array<() => void> = [];
    const run = vi.fn(async (value: number) => {
      await new Promise<void>((resolve) => releases.push(resolve));
      return value;
    });
    const render = latestOnly(run);
    const results = [render(1), render(2), render(3)];
    releases[0]!();
    await expect(results[0]).resolves.toBe(1);
    await expect(results[1]).resolves.toBeNull();
    releases[1]!();
    await expect(results[2]).resolves.toBe(3);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("goes on after a failure", async () => {
    const render = latestOnly(async (value: number) => {
      if (value === 1) throw new Error("lost");
      return value;
    });
    const failed = render(1);
    const next = render(2);
    await expect(failed).rejects.toThrow("lost");
    await expect(next).resolves.toBe(2);
  });
});

/** A worker that answers from a table, and records what it was asked. */
function fakeWorker(answers: Record<string, unknown>) {
  const asked: Array<{ kind: string; input: Record<string, unknown> }> = [];
  let listener: (event: MessageEvent) => void = () => {};
  const worker = {
    addEventListener: (type: string, added: typeof listener) => {
      if (type === "message") listener = added;
    },
    postMessage: (request: { id: number; kind: string; input: never }) => {
      asked.push(request);
      const output = answers[request.kind];
      const data = { ...request, ok: true, output };
      queueMicrotask(() => listener({ data } as MessageEvent));
    },
  } as unknown as Worker;
  return { worker, asked };
}

describe("createPhotoEngine", () => {
  const file = new File([], "photo.jpg");

  it("copies the file aside only once a field is wanted", async () => {
    const { worker, asked } = fakeWorker({
      load: { photo: 7, width: 30, height: 20 },
      open: { session: "s", status: "fresh", fields: { model: "X-T4" } },
      edit: { ok: true, value: "X-T5" },
    });
    const photo = await createPhotoEngine(worker).open(file, "image/jpeg");
    expect(photo).toMatchObject({ width: 30, height: 20 });
    expect(asked.map(({ kind }) => kind)).toEqual(["load"]);

    await photo!.fields();
    await photo!.setField("model", "X-T5");
    await photo!.close();
    expect(asked.map(({ kind }) => kind)).toEqual([
      ...["load", "open", "edit", "unload", "close"],
    ]);
    expect(asked[2]!.input).toMatchObject({ session: "s", id: "model" });
    expect(asked[3]!.input).toEqual({ photo: 7 });
  });

  it("opens nothing without a GPU", async () => {
    const { worker } = fakeWorker({ load: null });
    await expect(createPhotoEngine(worker).open(file)).resolves.toBeNull();
  });
});

describe("render requests", () => {
  const darkroom = {
    load: vi.fn(),
    unload: vi.fn(),
    render: vi.fn(async () => "frame"),
  };
  const services = { darkroom, workspace: {} } as never;
  const request = (mask: unknown) => ({
    id: 1,
    kind: "render",
    input: {
      photo: 1,
      overlays: [{ modules: { light: { exposure: 1 } }, opacity: 1, mask }],
      options: { longEdge: 100, histogram: true },
    },
  });

  it("reach the darkroom, and malformed ones do not", async () => {
    const good = request({ kind: "all" });
    await expect(handleImageRequest(good, services)).resolves.toBe("frame");
    expect(darkroom.render).toHaveBeenCalledWith(
      1,
      good.input.overlays,
      good.input.options,
    );
    await expect(
      handleImageRequest(request({ kind: "square" }), services),
    ).rejects.toThrow("Invalid");
    await expect(handleImageRequest(good)).rejects.toThrow("dedicated worker");
  });
});
