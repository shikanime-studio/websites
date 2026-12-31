// @vitest-environment node
import { Cause, Effect, ErrorReporter, Layer, Option, Schema } from "effect";
import { FetchHttpClient } from "effect/http";
import { Rpc, RpcGroup } from "effect/rpc";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { askApp } from "./ask";
import { studioRpc } from "./rpc-client";
import { answerRpc } from "./rpc-server";

const group = RpcGroup.make(Rpc.make("break", { payload: Schema.String }));

it("tells the reporter in the layer what a call died of", async () => {
  await fc.assert(
    fc.asyncProperty(fc.string(), async (why) => {
      const told: unknown[] = [];
      const reporter = ErrorReporter.make(({ cause }) => {
        told.push(Cause.squash(cause));
      });
      const handlers = group.toLayer({
        break: (message) => Effect.die(new Error(message)),
      });
      const { run } = studioRpc(
        "test/Rpc",
        group,
        () => (input, init) =>
          answerRpc(
            group,
            Layer.merge(handlers, ErrorReporter.layer([reporter])),
            new Request(input, init),
          ),
        Layer.empty,
      );
      // The page hears that it broke, and never of what.
      await expect(run((client) => client("break", why))).rejects.toThrow(
        /^Something went wrong on the server$/,
      );
      expect(told).toEqual([new Error(why)]);
    }),
  );
});

const tracing = RpcGroup.make(
  Rpc.make("whoCalls", { success: Schema.NullOr(Schema.String) }),
);

/** Says in which trace the call was that this one came from. */
const whoCalls = tracing.toLayer({
  whoCalls: () =>
    Effect.map(Effect.orDie(Effect.currentSpan), ({ parent }) =>
      Option.getOrNull(Option.map(parent, ({ traceId }) => traceId)),
    ),
});

/** Asks another app from within a span, and gives both of what they know. */
const askWhoCalls = (headers: Record<string, string>) =>
  Effect.gen(function* () {
    const { traceId } = yield* Effect.orDie(Effect.currentSpan);
    const heard = yield* askApp(
      tracing,
      { url: "https://other.test/rpc", within: 5000 },
      (app) => app.whoCalls(),
    );
    return { traceId, heard };
  }).pipe(
    Effect.withSpan("asks"),
    Effect.provideService(FetchHttpClient.Fetch, (input, init) => {
      const request = new Request(input, init);
      for (const [name, value] of Object.entries(headers)) {
        request.headers.set(name, value);
      }
      return answerRpc(tracing, whoCalls, request);
    }),
    Effect.runPromise,
  );

it("goes on from the trace of the app that asks, and not of a page", async () => {
  const { traceId, heard } = await askWhoCalls({});
  expect(heard).toBe(traceId);
  for (const site of ["same-origin", "same-site", "cross-site", "none"]) {
    const page = await askWhoCalls({ "sec-fetch-site": site });
    expect(page.heard).not.toBe(page.traceId);
  }
});
