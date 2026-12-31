// @vitest-environment node
import { findInside } from "@shikanime-studio/std/inside";
import {
  capacityIn,
  OutOfCapacity,
} from "@shikanime-studio/std/out-of-capacity";
import { Cause, Effect, ErrorReporter, Layer, Option, Schema } from "effect";
import { FetchHttpClient } from "effect/http";
import { Rpc, RpcGroup } from "effect/rpc";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { askApp } from "./ask";
import { isAway } from "./copies";
import { studioRpc } from "./rpc-client";
import { answerRpc } from "./rpc-server";
import { TooFast } from "./too-fast";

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

it("answers nothing at all once a free limit of Cloudflare is reached", async () => {
  const D1 = new Error("D1's free tier daily row write limit");
  const answered = (send: () => Response | Promise<Response>) => {
    const answers: Response[] = [];
    const { call, run } = studioRpc(
      "test/Rpc",
      group,
      () => async () => {
        const answer = await send();
        answers.push(answer.clone());
        return answer;
      },
      Layer.empty,
    );
    return { answers, call, run };
  };
  const handlers = group.toLayer({
    break: () => Effect.die(new Error("Failed query", { cause: D1 })),
  });
  const ofOurs = answered(() =>
    answerRpc(
      group,
      handlers,
      new Request("https://app.test/rpc", {
        method: "POST",
        body: JSON.stringify([
          { _tag: "Request", id: "1", tag: "break", payload: "", headers: [] },
        ]),
      }),
    ),
  );
  const ofCloudflare = answered(
    () => new Response("<h1>Error 1027</h1>", { status: 429 }),
  );
  for (const { call, run } of [ofOurs, ofCloudflare]) {
    // It counts as no answer, so copies stay and changes are sent again.
    const error = await Effect.runPromise(
      Effect.flip(call((client) => client("break", ""))),
    );
    expect(isAway(error)).toBe(true);
    expect(capacityIn(error, 0)?.until).toBeGreaterThan(Date.now());
    await expect(run((client) => client("break", ""))).rejects.toBeInstanceOf(
      OutOfCapacity,
    );
  }
  expect(ofOurs.answers.map(({ status }) => status)).toEqual([503, 503]);
});

it("hears that it asked too often, as what stands before an app says it", async () => {
  const { call } = studioRpc(
    "test/Rpc",
    group,
    () => () =>
      Promise.resolve(
        Response.json(Schema.encodeSync(TooFast)(new TooFast()), {
          status: 429,
        }),
      ),
    Layer.empty,
  );
  const error = await Effect.runPromise(
    Effect.flip(call((client) => client("break", ""))),
  );
  const isTooFast = Schema.is(TooFast);
  expect(
    findInside(error, (inside) => (isTooFast(inside) ? inside : null)),
  ).toEqual(new TooFast());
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
