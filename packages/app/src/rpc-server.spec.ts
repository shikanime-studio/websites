// @vitest-environment node
import { Cause, Effect, ErrorReporter, Layer, Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import * as fc from "fast-check";
import { expect, it } from "vitest";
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
