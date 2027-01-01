import type { Layer } from "effect";
import type { AppBridge, BridgeOptions } from "./bridge";
import type { ToldTool } from "./messages";
import type { Reply, Request } from "./page";
import { NodeSocketServer } from "@effect/platform-node";
import { Settings } from "@shikanime-studio/std";
import {
  Deferred,
  Duration,
  Effect,
  Equal,
  Exit,
  Fiber,
  Option,
  Scope,
  Stream,
  SubscriptionRef,
} from "effect";
import {
  layerWebSocketConstructorGlobal,
  makeWebSocket,
} from "effect/socket/Socket";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { appNames } from "./apps";
import { Bridge } from "./bridge";
import { bridgePolicy } from "./lib/policy";
import { ToBridgeSchema, ToPageSchema, WireVersion } from "./messages";
import { servePage } from "./page";
import { talk } from "./talk";
import { toldTools } from "./testings/told-tools";

/** Both ends over a real WebSocket, without a browser or an assistant. */

const key = "0123456789abcdef".repeat(4);
const others = "f".repeat(64);
const app = "fade";
const patience = Effect.runSync(Settings.decided({})(bridgePolicy));

const withBridge = <A, E>(
  use: (
    bridge: AppBridge,
    port: number,
  ) => Effect.Effect<
    A,
    E,
    Scope.Scope | Layer.Success<typeof layerWebSocketConstructorGlobal>
  >,
  options: Partial<BridgeOptions> = {},
) =>
  Effect.gen(function* () {
    const bridge = (yield* Bridge)[app];
    const server = yield* NodeSocketServer.makeWebSocket({
      host: "127.0.0.1",
      port: 0,
    });
    yield* Effect.forkScoped(server.run(bridge.attach));
    const { address } = server;
    if (!("port" in address)) throw new Error("Not a port");
    return yield* use(bridge, address.port);
  }).pipe(
    Effect.scoped,
    Effect.provide([
      Bridge.layer({ key: Effect.succeed(key), ...patience, ...options }),
      layerWebSocketConstructorGlobal,
    ]),
    Effect.runPromise,
  );

/** A page that is connected once this returns. */
const openPage = Effect.fnUntraced(function* (
  port: number,
  answer: (request: Request) => Effect.Effect<Reply>,
  own = key,
  tools: Stream.Stream<readonly ToldTool[]> = Stream.empty,
) {
  const open = yield* Deferred.make<void>();
  const page = yield* servePage({
    port,
    key: own,
    onOpen: Effect.asVoid(Deferred.succeed(open, undefined)),
    answer,
    tools,
  }).pipe(Effect.forkScoped);
  // Attached a moment after the page hears so.
  yield* Effect.raceFirst(Deferred.await(open), Fiber.await(page));
  yield* Effect.sleep("20 millis");
  return page;
});

const echo = ({ tool, input, by }: Request) =>
  Effect.succeed<Reply>({ _tag: "answer", value: { tool, input, by } });

describe("the bridge", () => {
  it("gives every question its own answer, in whatever order they come", async () => {
    const asked = fc.array(
      fc.record({
        input: fc.jsonValue(),
        wait: fc.integer({ min: 0, max: 5 }),
      }),
      { minLength: 1, maxLength: 8 },
    );
    await withBridge((bridge, port) =>
      Effect.gen(function* () {
        yield* openPage(port, (request) =>
          Effect.delay(echo(request), (request.input as { wait: number }).wait),
        );
        yield* Effect.promise(() =>
          fc.assert(
            fc.asyncProperty(asked, async (inputs) => {
              const answers = await Effect.runPromise(
                Effect.forEach(
                  inputs,
                  (input) => bridge.ask({ tool: "t", input, by: "me" }),
                  { concurrency: "unbounded" },
                ),
              );
              expect(answers.map(({ value }) => value)).toEqual(
                // As JSON has it, which knows no negative zero.
                inputs.map((input) => ({
                  tool: "t",
                  input: JSON.parse(JSON.stringify(input)),
                  by: "me",
                })),
              );
            }),
            { numRuns: 30 },
          ),
        );
      }),
    );
  });

  it("passes on why Fade cannot do something", async () => {
    const error = await withBridge((bridge, port) =>
      Effect.gen(function* () {
        yield* openPage(port, () =>
          Effect.succeed({ _tag: "failure", message: "No folder is open." }),
        );
        return yield* Effect.flip(bridge.ask({ tool: "t", input: {}, by: "" }));
      }),
    );
    expect(error).toMatchObject({ message: "No folder is open." });
  });

  it("turns the page of another person away, and never asks it anything", async () => {
    const [exit, error] = await withBridge((bridge, port) =>
      Effect.gen(function* () {
        const page = yield* openPage(port, echo, others);
        const asked = yield* Effect.flip(
          bridge.ask({ tool: "t", input: {}, by: "" }),
        );
        expect(yield* bridge.isOther).toBe(true);
        // The tab of the same person is welcome all the same.
        yield* openPage(port, echo);
        expect(yield* bridge.isOther).toBe(false);
        return [yield* Fiber.await(page), asked] as const;
      }),
    );
    expect(JSON.stringify(exit)).toContain("otherPerson");
    expect(error._tag).toBe("PageAway");
  });

  it("says nothing to a page before somebody signed in", async () => {
    let own: string | null = null;
    await withBridge(
      (bridge, port) =>
        Effect.gen(function* () {
          const page = yield* openPage(port, echo);
          expect(JSON.stringify(yield* Fiber.await(page))).not.toContain(
            "otherPerson",
          );
          expect(yield* bridge.isOther).toBe(false);
          own = key;
          yield* openPage(port, echo);
          const { value } = yield* bridge.ask({ tool: "t", input: {}, by: "" });
          expect(value).toMatchObject({ tool: "t" });
        }),
      { key: Effect.sync(() => own) },
    );
  });

  it("is not heard by a page when it does not know the key", async () => {
    const asked: Request[] = [];
    const exit = await Effect.gen(function* () {
      const server = yield* NodeSocketServer.makeWebSocket({
        host: "127.0.0.1",
        port: 0,
      });
      yield* server
        .run((socket) =>
          Effect.gen(function* () {
            const { receive, send } = yield* talk(
              socket,
              ToBridgeSchema,
              ToPageSchema,
            );
            yield* send({ _tag: "hello", version: WireVersion, nonce: "n" });
            yield* receive;
            yield* send({ _tag: "welcome", proof: "00" });
            yield* send({ _tag: "call", id: 1, tool: "t", input: {}, by: "x" });
            yield* receive;
          }).pipe(Effect.scoped, Effect.ignore),
        )
        .pipe(Effect.forkScoped);
      const { address } = server;
      const page = yield* openPage(
        "port" in address ? address.port : 0,
        (request) => {
          asked.push(request);
          return echo(request);
        },
      );
      return yield* Fiber.await(page);
    }).pipe(
      Effect.scoped,
      Effect.provide(layerWebSocketConstructorGlobal),
      Effect.runPromise,
    );
    expect(JSON.stringify(exit)).toContain("otherPerson");
    expect(asked).toEqual([]);
  });

  it("asks the tab that connected last, and tells the one before", async () => {
    const [value, exit] = await withBridge((bridge, port) =>
      Effect.gen(function* () {
        const say = (value: string) => () =>
          Effect.succeed<Reply>({ _tag: "answer", value });
        const first = yield* openPage(port, say("first"));
        yield* openPage(port, say("second"));
        const answer = yield* bridge.ask({ tool: "t", input: {}, by: "" });
        return [answer.value, yield* Fiber.await(first)] as const;
      }),
    );
    expect(value).toBe("second");
    expect(JSON.stringify(exit)).toContain("replaced");
  });

  it("waits for an answer as long as it was told, and no longer", async () => {
    const error = await withBridge(
      (bridge, port) =>
        Effect.gen(function* () {
          yield* openPage(port, () => Effect.never);
          return yield* bridge
            .ask({ tool: "t", input: {}, by: "" })
            .pipe(Effect.flip, Effect.timeout("4 seconds"));
        }),
      { answer: Duration.millis(50) },
    );
    expect(error._tag).toBe("PageFailed");
  });

  it("does not wait for a tab that closed", async () => {
    const error = await withBridge((bridge, port) =>
      Effect.gen(function* () {
        const tab = yield* Scope.make();
        const asked = yield* Deferred.make<void>();
        yield* openPage(port, () =>
          Effect.andThen(Deferred.succeed(asked, undefined), Effect.never),
        ).pipe(Scope.provide(tab));
        const answer = yield* bridge
          .ask({ tool: "t", input: {}, by: "" })
          .pipe(Effect.flip, Effect.forkChild);
        yield* Deferred.await(asked);
        yield* Scope.close(tab, Exit.void);
        return yield* Fiber.join(answer);
      }),
    );
    expect(error._tag).toBe("PageAway");
  });

  it("hears what the tab adds to the tools, after each change", async () => {
    const lists = fc.array(toldTools, { minLength: 1, maxLength: 4 });
    await withBridge((bridge, port) =>
      Effect.promise(() =>
        fc.assert(
          fc.asyncProperty(lists, (all) =>
            Effect.gen(function* () {
              yield* openPage(port, echo, key, Stream.fromIterable(all));
              const last = all.at(-1)!;
              const heard = yield* SubscriptionRef.changes(bridge.told).pipe(
                Stream.filter((told) => Equal.equals(told, last)),
                Stream.runHead,
                Effect.timeout("2 seconds"),
              );
              expect(Option.getOrNull(heard)).toEqual(last);
            }).pipe(
              Effect.scoped,
              Effect.provide(layerWebSocketConstructorGlobal),
              Effect.runPromise,
            ),
          ),
          { numRuns: 15 },
        ),
      ),
    );
  });

  it("asks each app its own questions, however many are open", async () => {
    await Effect.gen(function* () {
      const bridges = yield* Bridge;
      for (const name of appNames) {
        const server = yield* NodeSocketServer.makeWebSocket({
          host: "127.0.0.1",
          port: 0,
        });
        yield* Effect.forkScoped(server.run(bridges[name].attach));
        const { address } = server;
        yield* openPage("port" in address ? address.port : 0, () =>
          Effect.succeed({ _tag: "answer", value: name }),
        );
      }
      const answers = yield* Effect.forEach(appNames, (name) =>
        bridges[name].ask({ tool: "t", input: {}, by: "" }),
      );
      expect(answers.map(({ value }) => value)).toEqual(appNames);
    }).pipe(
      Effect.scoped,
      Effect.provide([
        Bridge.layer({ key: Effect.succeed(key), ...patience }),
        layerWebSocketConstructorGlobal,
      ]),
      Effect.runPromise,
    );
  });

  it("does not trust what never proves itself", async () => {
    const error = await withBridge((bridge, port) =>
      Effect.gen(function* () {
        const socket = yield* makeWebSocket(`ws://127.0.0.1:${port}`);
        const { receive, send } = yield* talk(
          socket,
          ToPageSchema,
          ToBridgeSchema,
        );
        yield* receive;
        yield* send({ _tag: "answer", id: 1, value: "mine" });
        return yield* Effect.flip(bridge.ask({ tool: "t", input: {}, by: "" }));
      }),
    );
    expect(error._tag).toBe("PageAway");
  });
});
