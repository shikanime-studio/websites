import type { Reply, Request } from "./page";
import { NodeSocketServer } from "@effect/platform-node";
import { Deferred, Effect, Exit, Fiber, Stream } from "effect";
import { layerWebSocketConstructorGlobal } from "effect/socket/Socket";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { ToBridgeSchema, ToPageSchema, WireVersion } from "./messages";
import { servePage } from "./page";
import { prove } from "./pairing";
import { talk } from "./talk";

/**
 * The page with a program that may lie. `packages/companion` tests it with the
 * real one.
 */

const key = "0123456789abcdef".repeat(4);
const request: Request = { tool: "view_photo", input: {}, by: "Claude" };

interface Lies {
  readonly version?: number;
  /** What the program knows in place of the key. */
  readonly key?: string;
}

/** Greets a page and asks it something, whatever it thinks of that. */
const startProgram = Effect.fnUntraced(function* (lies: Lies) {
  const server = yield* NodeSocketServer.makeWebSocket({
    host: "127.0.0.1",
    port: 0,
  });
  const answer = yield* Deferred.make<unknown>();
  const greet = Effect.fnUntraced(function* (
    socket: Parameters<Parameters<typeof server.run>[0]>[0],
  ) {
    const { receive, send } = yield* talk(socket, ToBridgeSchema, ToPageSchema);
    const { version = WireVersion } = lies;
    yield* send({ _tag: "hello", version, nonce: "n" });
    const first = yield* receive;
    if (first._tag !== "prove") return;
    const nonces = { bridge: "n", page: first.nonce };
    const proof = yield* prove(lies.key ?? key, "bridge", nonces);
    yield* send({ _tag: "welcome", proof });
    yield* send({ _tag: "call", id: 1, ...request });
    yield* Deferred.succeed(answer, yield* receive);
  });
  yield* server
    .run((socket) => Effect.ignore(Effect.scoped(greet(socket))))
    .pipe(Effect.forkScoped);
  const { address } = server;
  return { port: "port" in address ? address.port : 0, answer };
});

/** What a page was asked by such a program, and how it ended. */
const meet = (lies: Lies) =>
  Effect.gen(function* () {
    const { port, answer } = yield* startProgram(lies);
    const asked: Request[] = [];
    const page = yield* servePage({
      ...{ port, key, onOpen: Effect.void, tools: Stream.empty },
      answer: (one) => {
        asked.push(one);
        return Effect.succeed<Reply>({ _tag: "answer", value: "done" });
      },
    }).pipe(Effect.forkScoped);
    const ended = Effect.map(Fiber.await(page), (exit) =>
      Exit.isFailure(exit) ? JSON.stringify(exit) : "",
    );
    const how = yield* Effect.raceFirst(Deferred.await(answer), ended);
    return { asked, how };
  }).pipe(
    Effect.scoped,
    Effect.provide(layerWebSocketConstructorGlobal),
    Effect.runPromise,
  );

describe("a page that meets a program", () => {
  it("answers one that knows the key", async () => {
    const { asked, how } = await meet({});
    expect(asked).toEqual([request]);
    expect(how).toEqual({ _tag: "answer", id: 1, value: "done" });
  });

  it("does not hear one that has another key", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.stringMatching(/^[\da-f]{64}$/).filter((other) => other !== key),
        async (other) => {
          const { asked, how } = await meet({ key: other });
          expect(asked).toEqual([]);
          expect(how).toContain("otherPerson");
        },
      ),
      { numRuns: 20 },
    );
  });

  it("does not hear one of another version", async () => {
    const { asked, how } = await meet({ version: WireVersion + 1 });
    expect(asked).toEqual([]);
    expect(how).toContain("otherVersion");
  });
});
