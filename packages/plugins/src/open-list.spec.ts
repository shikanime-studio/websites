import { Effect, Exit, Scope } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { compareIds } from "./internal/compare-ids";
import * as OpenList from "./open-list";
import { CurrentPlugin } from "./plugin";

interface Tool {
  readonly id: string;
  readonly rank: number;
  readonly by: string;
}

const tools = fc.uniqueArray(
  fc.record<Tool>({
    id: fc.constantFrom("crop", "curve", "grain", "light"),
    rank: fc.integer({ min: 0, max: 2 }),
    by: fc.constantFrom("a", "b", "c"),
  }),
  { selector: (tool) => `${tool.by}/${tool.id}` },
);

const make = OpenList.make<Tool>((a, b) => a.rank - b.rank);

describe("an open list", () => {
  it("does not depend on the order of adding", () =>
    fc.assert(
      fc.asyncProperty(
        tools.chain((all) =>
          fc.tuple(
            fc.constant(all),
            fc.shuffledSubarray(all, { minLength: all.length }),
          ),
        ),
        async ([one, other]) => {
          const listOf = (all: ReadonlyArray<Tool>) =>
            Effect.scoped(
              Effect.gen(function* () {
                const list = yield* make;
                for (const tool of all)
                  yield* list
                    .add(tool)
                    .pipe(
                      Effect.provideService(CurrentPlugin, { id: tool.by }),
                    );
                return yield* list.entries;
              }),
            );
          const shown = await Effect.runPromise(listOf(one));
          expect(shown).toEqual(await Effect.runPromise(listOf(other)));

          // Each id once, from the first of its plugins, in the order asked for.
          expect(shown.map((tool) => tool.id).sort()).toEqual(
            [...new Set(one.map((tool) => tool.id))].sort(),
          );
          for (const tool of shown)
            expect(
              one.some((rival) => rival.id === tool.id && rival.by < tool.by),
            ).toBe(false);
          for (const [index, tool] of shown.slice(1).entries())
            expect(
              shown[index]!.rank - tool.rank ||
                compareIds(shown[index]!.id, tool.id),
            ).toBeLessThan(0);
        },
      ),
    ));

  it("loses exactly what is taken back", () =>
    fc.assert(
      fc.asyncProperty(
        tools.chain((all) => fc.tuple(fc.constant(all), fc.subarray(all))),
        async ([all, taken]) => {
          await Effect.runPromise(
            Effect.scoped(
              Effect.gen(function* () {
                const list = yield* make;
                const rest = yield* make;
                for (const tool of all) {
                  const scope = yield* Scope.make();
                  const add = (to: typeof list) =>
                    to
                      .add(tool)
                      .pipe(
                        Effect.provideService(CurrentPlugin, { id: tool.by }),
                      );
                  yield* add(list).pipe(Scope.provide(scope));
                  if (taken.includes(tool))
                    yield* Scope.close(scope, Exit.void);
                  else yield* add(rest);
                }
                expect(yield* list.entries).toEqual(yield* rest.entries);
              }),
            ),
          );
        },
      ),
    ));

  it("refuses the same id twice from one plugin, and keeps the first", async () => {
    const first: Tool = { id: "crop", rank: 0, by: "a" };
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const list = yield* make;
          yield* list.add(first);
          const error = yield* Effect.flip(list.add({ ...first, rank: 1 }));
          expect(error).toEqual(
            new OpenList.DuplicateEntry({ plugin: "a", entry: "crop" }),
          );
          expect(yield* list.entries).toEqual([first]);
        }),
      ).pipe(Effect.provideService(CurrentPlugin, { id: "a" })),
    );
  });
});
