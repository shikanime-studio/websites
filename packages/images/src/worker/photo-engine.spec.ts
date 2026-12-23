import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createPhotoEngine, latestOnly } from "./photo-engine";

describe("latestOnly", () => {
  it("runs one call at a time, and always the newest", async () => {
    // Calls come in and running ones end (some badly), in any order.
    const event = fc.constantFrom("call", "finish", "fail");
    await fc.assert(
      fc.property(fc.array(event, { maxLength: 30 }), async (events) => {
        const started: number[] = [];
        let end: ((isOk: boolean) => void) | null = null;
        const call = latestOnly(
          (value: number) =>
            new Promise<number>((resolve, reject) => {
              expect(end).toBeNull();
              started.push(value);
              end = (isOk) => {
                end = null;
                if (isOk) resolve(value);
                else reject(new Error(`lost ${value}`));
              };
            }),
        );
        const settle = () => new Promise((resolve) => setTimeout(resolve));

        const results: Array<Promise<unknown>> = [];
        const failed = new Set<number>();
        for (const kind of events) {
          if (kind === "call") {
            results.push(
              call(results.length).catch((error: Error) => error.message),
            );
          } else if (end) {
            if (kind === "fail") failed.add(started.at(-1)!);
            (end as (isOk: boolean) => void)(kind === "finish");
            await settle();
          }
        }
        // The running call, then the one that waits for it.
        for (let left = 0; left < 2; left++) {
          (end as ((isOk: boolean) => void) | null)?.(true);
          await settle();
        }

        expect(started).toEqual([...started].sort((a, b) => a - b));
        if (results.length > 0) expect(started.at(-1)).toBe(results.length - 1);
        expect(await Promise.all(results)).toEqual(
          results.map((_, i) => {
            if (!started.includes(i)) return null;
            return failed.has(i) ? `lost ${i}` : i;
          }),
        );
      }),
    );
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

  it("copies the file aside once, and only when a field is wanted", async () => {
    const use = fc.constantFrom("render", "fields", "setField", "save");
    await fc.assert(
      fc.property(fc.array(use), fc.boolean(), async (uses, discard) => {
        const { worker, asked } = fakeWorker({
          load: { photo: 7, width: 30, height: 20 },
          open: { session: "s", status: "fresh", fields: { model: "X-T4" } },
        });
        const photo = await createPhotoEngine(worker).open(file, "image/jpeg");
        expect(photo).toMatchObject({ width: 30, height: 20 });
        const actions = {
          render: () => photo!.render([], { longEdge: 10 }),
          fields: () => photo!.fields(),
          setField: () => photo!.setField("model", "X-T5"),
          save: () => photo!.save({} as FileSystemFileHandle),
        };
        for (const name of uses) await actions[name]();
        await photo!.close({ discard });

        const wantsCopy = uses.some((name) => name !== "render");
        const count = (kind: string) =>
          asked.filter((request) => request.kind === kind).length;
        expect(count("open")).toBe(wantsCopy ? 1 : 0);
        expect(count("close")).toBe(wantsCopy ? 1 : 0);
        expect(count("unload")).toBe(1);
        // Every later message names what the worker gave.
        for (const { kind, input } of asked) {
          if (kind === "load" || kind === "open") continue;
          const isPhoto = kind === "render" || kind === "unload";
          expect(input).toMatchObject(isPhoto ? { photo: 7 } : { session: "s" });
        }
        if (wantsCopy) expect(asked.at(-1)!.input.discard).toBe(discard);
      }),
    );
  });

  it("opens nothing without a GPU", async () => {
    const { worker } = fakeWorker({ load: null });
    await expect(createPhotoEngine(worker).open(file)).resolves.toBeNull();
  });
});
