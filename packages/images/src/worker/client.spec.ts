import type { ImageWorkerRequest } from "./protocol";
import * as fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { createImageWorkerClient } from "./client";

/** A worker that answers only when told to. */
function createHeldWorker() {
  const target = new EventTarget();
  const asked: ImageWorkerRequest[] = [];
  const terminate = vi.fn();
  const worker = Object.assign(target, {
    postMessage: (request: ImageWorkerRequest) => void asked.push(request),
    terminate,
  }) as unknown as Worker;
  return {
    worker,
    asked,
    terminate,
    answer: (data: unknown) =>
      target.dispatchEvent(new MessageEvent("message", { data })),
    crash: (message: string) =>
      target.dispatchEvent(Object.assign(new Event("error"), { message })),
  };
}

const ask = (client: ReturnType<typeof createImageWorkerClient>, i: number) =>
  client
    .run("unload", { photo: i })
    .then((value: unknown) => ({ value }), (error: Error) => error.message);

describe("createImageWorkerClient", () => {
  it("gives each call its own answer, in whatever order they come", async () => {
    const calls = fc.array(fc.boolean(), { minLength: 1, maxLength: 20 });
    const answered = calls.chain((succeeds) =>
      fc.record({
        succeeds: fc.constant(succeeds),
        order: fc.shuffledSubarray([...succeeds.keys()]),
      }),
    );
    await fc.assert(
      fc.property(answered, async ({ succeeds, order }) => {
        const { worker, asked, answer, crash } = createHeldWorker();
        const client = createImageWorkerClient(worker);
        const results = succeeds.map((_, i) => ask(client, i));
        expect(asked.map(({ input }) => input)).toEqual(
          succeeds.map((_, photo) => ({ photo })),
        );

        answer({ id: -1, ok: true, output: "for nobody" });
        for (const i of order) {
          const { id } = asked[i]!;
          answer({ id, ok: succeeds[i], output: i, error: `failed ${i}` });
          answer({ id, ok: true, output: "a second time" });
        }
        // Whoever still waits is told, rather than left waiting.
        crash("out of memory");
        expect(await Promise.all(results)).toEqual(
          succeeds.map((isOk, i) => {
            if (!order.includes(i)) return "out of memory";
            return isOk ? { value: i } : `failed ${i}`;
          }),
        );
      }),
    );
  });

  it("stops the worker, and whatever waits for it, when disposed", async () => {
    const { worker, asked, answer, terminate } = createHeldWorker();
    const client = createImageWorkerClient(worker);
    const result = ask(client, 1);
    client.dispose();
    answer({ id: asked[0]!.id, ok: true, output: 1 });
    expect(await result).toBe("image worker disposed");
    expect(terminate).toHaveBeenCalledOnce();
  });
});
