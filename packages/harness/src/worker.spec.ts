import type { Reply } from "./model";
import type { OwnKey } from "./own-key";
import type { Tool } from "./tool";
import { BrowserWorkerRunner } from "@effect/platform-browser";
import { Effect, Fiber, Layer, Redacted, Stream } from "effect";
import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as Conversation from "./conversation";
import { sent } from "./testings/provider";
import * as Worker from "./worker";

const model: OwnKey = {
  ...{ provider: "openrouter", model: "openrouter/free" },
  key: Redacted.make(`sk-or-v1-${"a".repeat(64)}`),
};

/** Workers that think, on the other end of a channel of the platform. */
const spawning = Effect.acquireRelease(
  Effect.sync(() => {
    const running: Array<Fiber.Fiber<never, unknown>> = [];
    const ports: Array<MessagePort> = [];
    const spawn = () => {
      const { port1, port2 } = new MessageChannel();
      ports.push(port1, port2);
      const server = Worker.layer(BrowserWorkerRunner.layerMessagePort(port2));
      running.push(Effect.runFork(Layer.launch(server)));
      return port1;
    };
    return { spawn, running, ports };
  }),
  ({ running, ports }) =>
    Effect.andThen(
      Fiber.interruptAll(running),
      Effect.sync(() => ports.forEach((port) => port.close())),
    ),
);

function provider(replies: ReadonlyArray<Reply>) {
  let at = 0;
  vi.stubGlobal("fetch", () => {
    const reply = replies[at] ?? { text: "", calls: [] };
    at += 1;
    return Promise.resolve(sent.openrouter(reply, btoa("signed")));
  });
}

const amounts = fc.array(fc.integer({ min: -100, max: 100 }), {
  maxLength: 4,
});
const words = fc.stringMatching(/^[a-z]{1,20}$/);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("a worker that thinks", () => {
  it(
    "uses the tools of the page, and tells it all, ask after ask",
    () =>
      fc.assert(
        fc.asyncProperty(
          fc.array(fc.tuple(amounts, words), { minLength: 1, maxLength: 2 }),
          async (asks) => {
            provider(
              asks.flatMap(([all, text]) => [
                ...all.map((amount) => ({
                  text: "",
                  calls: [{ tool: "light", input: { amount } }],
                })),
                { text, calls: [] },
              ]),
            );
            const ran: Array<unknown> = [];
            const light: Tool = {
              ...{ name: "light", description: "Sets light" },
              inputSchema: {
                type: "object",
                properties: { amount: { type: "integer" } },
              },
              run: (input) =>
                Effect.sync(() => {
                  ran.push(input);
                  return "Done";
                }),
            };
            const said = await Effect.runPromise(
              Effect.gen(function* () {
                const { spawn, running } = yield* spawning;
                const { ask } = yield* Conversation.make({
                  ...{ model, spawn, instructions: "Edit.", tools: [light] },
                });
                const all = yield* Effect.forEach(asks, () =>
                  Stream.runCollect(ask({ text: "Brighter", situation: "-" })),
                );
                expect(running).toHaveLength(1);
                return all.map((events) => [...events].at(-1));
              }).pipe(Effect.scoped),
            );
            expect(ran).toEqual(
              asks.flatMap(([all]) => all.map((amount) => ({ amount }))),
            );
            expect(said).toMatchObject(
              asks.map(([, text]) => ({ _tag: "Said", text })),
            );
          },
        ),
        { numRuns: 15 },
      ),
    60_000,
  );

  it("says that it broke when there is no worker to be had", async () => {
    const { reason } = await Effect.runPromise(
      Conversation.make({
        ...{ model, instructions: "Edit.", tools: [] },
        spawn: () => {
          throw new Error("no memory");
        },
      }).pipe(Effect.scoped, Effect.flip),
    );
    expect(reason).toBe("broken");
  });

  it("breaks off an ask when its worker is lost", async () => {
    vi.stubGlobal("fetch", () => new Promise(() => undefined));
    const { reason } = await Effect.runPromise(
      Effect.gen(function* () {
        const { spawn, ports } = yield* spawning;
        const { ask } = yield* Conversation.make({
          ...{ model, spawn, instructions: "Edit.", tools: [] },
        });
        // As a browser says that a worker ran out of memory.
        yield* Effect.forkChild(
          Effect.delay(
            Effect.sync(() => ports[0]?.dispatchEvent(new Event("error"))),
            50,
          ),
        );
        return yield* Stream.runDrain(ask({ text: "Hi", situation: "-" }));
      }).pipe(Effect.scoped, Effect.flip),
    );
    expect(reason).toBe("broken");
  });
});
