import type { Permission } from "./permission";
import { Deferred, Effect, Fiber } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as Gate from "./gate";
import { keyOf } from "./permission";
import { anyPermission } from "./testings/permission";

const anyAnswer = fc.constantFrom<Gate.Answer>("once", "always", "no");

/** What a module and a person do, one after the other. */
const anyStep = fc.oneof(
  fc.record({ does: fc.constant("use" as const), at: fc.nat() }),
  fc.record({ does: fc.constant("say" as const), at: fc.nat(), anyAnswer }),
);

const anyNeeds = fc.uniqueArray(anyPermission, {
  selector: keyOf,
  minLength: 1,
});

const run = <A, E>(effect: Effect.Effect<A, E>) => Effect.runPromise(effect);

describe("gate", () => {
  it("lets in only what was allowed, and asks only once", async () => {
    await fc.assert(
      fc.asyncProperty(
        anyNeeds,
        fc.array(anyStep),
        fc.func(anyAnswer),
        fc.array(fc.nat()),
        async (needs, steps, replies, keptAt) => {
          const at = (index: number): Permission =>
            needs[index % needs.length]!;
          const kept = keptAt.map(at);
          // The model: what was last said of each.
          const said = new Map(
            kept.map((one) => [keyOf(one), "always" as Gate.Answer]),
          );
          let questions = 0;
          const ask = ({ permission }: Gate.Question) =>
            Effect.sync(() => {
              questions++;
              expect(said.has(keyOf(permission))).toBe(false);
              const answer = replies(questions);
              said.set(keyOf(permission), answer);
              return answer;
            });
          await run(
            Effect.gen(function* () {
              const gate = yield* Gate.make({ needs, kept, ask });
              for (const step of steps) {
                const permission = at(step.at);
                if (step.does === "say") {
                  said.set(keyOf(permission), step.anyAnswer);
                  yield* gate.answer(permission, step.anyAnswer);
                  continue;
                }
                const got = yield* gate
                  .use(permission, Effect.succeed("in"))
                  .pipe(Effect.orElseSucceed(() => "out"));
                expect(got).toBe(
                  said.get(keyOf(permission)) === "no" ? "out" : "in",
                );
              }
            }),
          );
          expect(questions).toBeLessThanOrEqual(needs.length);
        },
      ),
    );
  });

  it("never asks for what the module did not say", async () => {
    await fc.assert(
      fc.asyncProperty(anyNeeds, async ([one, ...needs]) => {
        const ask = () => Effect.die("asked");
        const error = await run(
          Gate.make({ needs, kept: [one!], ask }).pipe(
            Effect.flatMap((gate) => gate.use(one!, Effect.die("ran"))),
            Effect.flip,
          ),
        );
        expect(error).toMatchObject({
          reason: "undeclared",
          permission: keyOf(one!),
        });
      }),
    );
  });

  it("asks once for several that wait for the same", async () => {
    await fc.assert(
      fc.asyncProperty(
        anyPermission,
        fc.integer({ min: 2, max: 9 }),
        async (permission, count) => {
          let questions = 0;
          const ask = () =>
            Effect.sync((): Gate.Answer => {
              questions++;
              return "once";
            }).pipe(Effect.tap(() => Effect.yieldNow));
          const all = await run(
            Gate.make({ needs: [permission], kept: [], ask }).pipe(
              Effect.flatMap((gate) =>
                Effect.all(
                  Array.from({ length: count }, (_, index) =>
                    gate.use(permission, Effect.succeed(index)),
                  ),
                  { concurrency: "unbounded" },
                ),
              ),
            ),
          );
          expect(all).toHaveLength(count);
          expect(questions).toBe(1);
        },
      ),
    );
  });

  it("stops what runs once its permission is taken back", async () => {
    await fc.assert(
      fc.asyncProperty(anyPermission, async (permission) => {
        let isStopped = false;
        const error = await run(
          Effect.gen(function* () {
            const gate = yield* Gate.make({
              needs: [permission],
              kept: [permission],
              ask: () => Effect.die("asked"),
            });
            const started = yield* Deferred.make<void>();
            const endless = Deferred.succeed(started, undefined).pipe(
              Effect.andThen(Effect.never),
              Effect.onInterrupt(() =>
                Effect.sync(() => {
                  isStopped = true;
                }),
              ),
            );
            const running = yield* Effect.forkChild(
              Effect.flip(gate.use(permission, endless)),
            );
            yield* Deferred.await(started);
            yield* gate.answer(permission, "no");
            return yield* Fiber.join(running);
          }),
        );
        expect(error).toMatchObject({ reason: "no" });
        expect(isStopped).toBe(true);
      }),
    );
  });
});
