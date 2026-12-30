import { Cause, Effect, Exit, Schema } from "effect";
import { Rpc, RpcSerialization } from "effect/rpc";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { hiddenDefect, make } from "./rpc";

const call = make("ask", { success: Schema.Number, error: Schema.String });
const serializations = [
  RpcSerialization.layerJson,
  RpcSerialization.layerSchemaBinary(),
];

/** An exit as the other side has it, once it went over the network. */
const sent = (exit: Exit.Exit<number, string>) =>
  Effect.forEach(serializations, (layer) =>
    Effect.gen(function* () {
      const { codecFor } = yield* RpcSerialization.RpcSerialization;
      const codec = codecFor(Rpc.exitSchema(call));
      const wire = yield* Schema.encodeUnknownEffect(codec)(exit);
      return yield* Schema.decodeUnknownEffect(codec)(wire);
    }).pipe(Effect.provide(layer)),
  ).pipe(Effect.runPromise);

describe("make", () => {
  it("keeps what broke on the server, whatever it is", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.oneof(
          fc.string().map((words) => new Error(words)),
          fc.anything(),
        ),
        async (defect) => {
          for (const exit of await sent(Exit.die(defect))) {
            expect(exit).toEqual(Exit.die(new Error(hiddenDefect)));
          }
        },
      ),
    );
  });

  it("gives answers and refusals as they are", async () => {
    await fc.assert(
      fc.asyncProperty(fc.integer(), fc.string(), async (answer, refusal) => {
        for (const exit of await sent(Exit.succeed(answer))) {
          expect(exit).toEqual(Exit.succeed(answer));
        }
        for (const exit of await sent(Exit.fail(refusal))) {
          expect(exit).toEqual(Exit.failCause(Cause.fail(refusal)));
        }
      }),
    );
  });
});
