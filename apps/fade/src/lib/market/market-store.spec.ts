import type {
  SharedContent,
  SharedWords,
} from "@shikanime-studio/fade-sdk/shared-module";
// @vitest-environment node
import type { TestDatabase, TestPerson } from "../sharing/projects-fixture";
import { LookTags } from "@shikanime-studio/effects/tags";
import {
  MarketSchema,
  WordsSchema,
} from "@shikanime-studio/fade-sdk/shared-module";
import { Effect, Result, Schema } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { openDatabase } from "../sharing/projects-fixture";
import {
  acceptVersion,
  countAdded,
  dismissReports,
  leaveMarket,
  listMarket,
  listSent,
  listToReview,
  MostShared,
  MostVersions,
  reportModule,
  resumeModule,
  returnVersion,
  sendVersion,
  stopModule,
} from "./market-store";

// Each change goes to a real database, and there are hundreds.
vi.setConfig({ testTimeout: 180_000 });

/** The marketplace, against a model of it in memory. */

let fade: TestDatabase;
let people: readonly TestPerson[];
let admin: TestPerson;
beforeAll(async () => {
  fade = await openDatabase();
  people = [await fade.newPerson(), await fade.newPerson()];
  admin = await fade.newPerson();
}, 60_000);
afterAll(() => fade.dispose());

const run = <A, E extends { readonly _tag: string }>(
  effect: Effect.Effect<A, E>,
) =>
  effect.pipe(
    Effect.mapError(({ _tag }) => _tag),
    Effect.result,
    Effect.runPromise,
  );
const listed = async () => Result.getOrThrow(await run(listMarket(fade.db)));
const toReview = async () =>
  Result.getOrThrow(await run(listToReview(fade.db)));

const line = fc
  .string({ minLength: 1, maxLength: 40 })
  .filter((text) => text.trim() === text);
const words: fc.Arbitrary<SharedWords> = fc.record({
  ...{ name: line, author: line, about: line },
  tags: fc.subarray([...LookTags], { minLength: 1 }),
});
const source = fc.string({ minLength: 1, maxLength: 200 });
/** JSON has no zero below zero. */
const amount = fc
  .double({ min: -1, max: 1, noNaN: true })
  .map((value) => value + 0);

/** Where an effect's sliders are in its picture. */
const shown = fc.dictionary(line, amount, { noNullPrototype: true });

/** Of each module, its kind stays the same. */
const kinds = ["effect", "preset", "effect"] as const;
const contentFor = (at: number): fc.Arbitrary<SharedContent> =>
  kinds[at] === "effect"
    ? fc.record(
        { _tag: fc.constant("effect"), source, shown },
        { requiredKeys: ["_tag", "source"] },
      )
    : amount.map((contrast) => ({
        _tag: "preset",
        modules: { light: { contrast } },
      }));

const module = fc.nat({ max: kinds.length - 1 });
const who = fc.nat({ max: 1 });
const step = fc.oneof(
  {
    weight: 4,
    arbitrary: module.chain((module) =>
      fc.record({
        _tag: fc.constant("send" as const),
        ...{ module: fc.constant(module), who, words },
        content: contentFor(module),
      }),
    ),
  },
  {
    weight: 4,
    arbitrary: fc.record({
      _tag: fc.constantFrom("accept" as const, "return" as const),
      module,
      /** How many versions ago the admin looked. */
      ago: fc.nat({ max: 1 }),
    }),
  },
  fc.record({ _tag: fc.constant("leave" as const), module, who }),
  fc.record({
    _tag: fc.constantFrom(
      ...(["add", "resume", "stop", "report", "dismiss"] as const),
    ),
    module,
  }),
);

interface Kept {
  readonly number: number;
  readonly words: SharedWords;
  readonly content: SharedContent;
}
interface Model {
  readonly owner: number;
  last: Kept;
  state: "accepted" | "replaced" | "returned" | "waiting";
  accepted: Kept | null;
  hasLeft: boolean;
  isStopped: boolean;
  added: number;
  reported: boolean;
}

describe("what people share", () => {
  it("is on the marketplace once accepted, as it was seen", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(step, { minLength: 5, maxLength: 30 }),
        async (steps) => {
          await fade.query("delete from shared_module");
          const { db } = fade;
          const ids = kinds.map(() => crypto.randomUUID());
          const model = new Map<number, Model>();
          const isOpen = (one: Model | undefined): one is Model =>
            !!one && !one.isStopped && !one.hasLeft && !!one.accepted;

          for (const step of steps) {
            const id = ids[step.module]!;
            const one = model.get(step.module);
            switch (step._tag) {
              case "send": {
                const { words, content } = step;
                const answer = await run(
                  sendVersion(db, people[step.who]!.user, {
                    ...{ module: id, words, content },
                  }),
                );
                if (one && one.owner !== step.who) {
                  expect(answer).toEqual(Result.fail("SharedModuleNotFound"));
                } else if (one?.isStopped) {
                  expect(answer).toEqual(Result.fail("SharedModuleStopped"));
                } else {
                  const number = (one?.last.number ?? 0) + 1;
                  expect(answer).toEqual(Result.succeed(number));
                  model.set(step.module, {
                    ...(one ?? {
                      ...{ owner: step.who, accepted: null, added: 0 },
                      ...{ hasLeft: false, isStopped: false, reported: false },
                    }),
                    ...{ last: { number, words, content }, state: "waiting" },
                  });
                }
                break;
              }
              case "accept":
              case "return": {
                const number = (one?.last.number ?? 1) - step.ago;
                const seen = { module: id, number };
                const answer = await run(
                  step._tag === "accept"
                    ? acceptVersion(db, admin.user, seen)
                    : returnVersion(db, admin.user, seen, "No"),
                );
                if (!one || one.state !== "waiting" || step.ago > 0) {
                  expect(answer).toEqual(Result.fail("NoLongerWaiting"));
                  break;
                }
                expect(answer).toEqual(Result.succeed(undefined));
                one.state = step._tag === "accept" ? "accepted" : "returned";
                if (step._tag === "accept") {
                  one.accepted = one.last;
                  one.hasLeft = false;
                }
                break;
              }
              case "leave": {
                const user = people[step.who]!.user;
                const answer = await run(leaveMarket(db, user, id));
                if (one?.owner !== step.who) {
                  expect(answer).toEqual(Result.fail("SharedModuleNotFound"));
                  break;
                }
                one!.hasLeft = true;
                if (one!.state === "waiting") one!.state = "replaced";
                break;
              }
              case "add":
                await run(countAdded(db, id));
                if (isOpen(one)) one.added++;
                break;
              case "stop":
                await run(stopModule(db, admin.user, id, "Harm"));
                if (!one) break;
                one.isStopped = true;
                one.reported = false;
                if (one.state === "waiting") one.state = "replaced";
                break;
              case "resume":
                await run(resumeModule(db, id));
                if (one) one.isStopped = false;
                break;
              case "report": {
                const answer = await run(
                  reportModule(db, people[0]!.user, id, "Odd"),
                );
                const isThere = !!one && !one.isStopped && !!one.accepted;
                expect(Result.isSuccess(answer)).toBe(isThere);
                if (isThere) one.reported = true;
                break;
              }
              case "dismiss":
                await run(dismissReports(db, id));
                if (one) one.reported = false;
            }
          }

          const byModule = (a: { module: string }, b: { module: string }) =>
            a.module < b.module ? -1 : 1;
          const all = Array.from(model, ([at, one]) => ({
            ...{ module: ids[at]!, ...one },
          }));

          const market = await listed();
          expect(Schema.is(MarketSchema)(market)).toBe(true);
          expect([...market.modules].sort(byModule)).toEqual(
            all
              .filter(isOpen)
              .map(({ module, accepted, added }) => ({
                ...{ module, added, ...accepted },
              }))
              .sort(byModule),
          );
          expect(market.stopped.map(({ module }) => module).sort()).toEqual(
            all
              .filter((one) => one.isStopped)
              .map(({ module }) => module)
              .sort(),
          );

          const review = await toReview();
          expect(
            review.waiting.map(({ sentAt: _, ...rest }) => rest).sort(byModule),
          ).toEqual(
            all
              .filter((one) => one.state === "waiting")
              .map(({ module, last, accepted }) => ({
                ...{ module, ...last, before: accepted },
              }))
              .sort(byModule),
          );
          expect(review.reported.map(({ module }) => module).sort()).toEqual(
            all
              .filter((one) => one.reported)
              .map(({ module }) => module)
              .sort(),
          );

          for (const [at, { user }] of people.entries()) {
            const sent = Result.getOrThrow(await run(listSent(db, user)));
            expect([...sent].sort(byModule)).toEqual(
              all
                .filter(({ owner }) => owner === at)
                .map((one) => ({
                  ...{ module: one.module, added: one.added },
                  ...{ number: one.last.number, words: one.last.words },
                  ...{
                    state: one.state,
                    stopped: one.isStopped ? "Harm" : null,
                  },
                  note: one.state === "returned" ? "No" : null,
                  shown: isOpen(one) ? one.accepted!.number : null,
                }))
                .sort(byModule),
            );
          }

          // What nobody looks at any more takes no room.
          const { results } = await fade.query(
            `select count(*) as count from shared_module_version
              where state = 'replaced'
                and (source is not null or settings is not null)`,
          );
          expect(results).toEqual([{ count: 0 }]);
        },
      ),
      { numRuns: 25 },
    );
  });

  it("is so many modules of a person at most", async () => {
    await fade.query("delete from shared_module");
    const [sample] = await fc.sample(words, { numRuns: 1 });
    const send = (module: string) =>
      run(
        sendVersion(fade.db, people[0]!.user, {
          ...{
            module,
            words: sample!,
            content: { _tag: "effect", source: "x" },
          },
        }),
      );
    const first = crypto.randomUUID();
    await send(first);
    for (let at = 1; at < MostShared; at++) await send(crypto.randomUUID());
    expect(await send(crypto.randomUUID())).toEqual(
      Result.fail("SharesTooMany"),
    );
    // The next version of one that is there needs no more room.
    expect(await send(first)).toEqual(Result.succeed(2));
    await fade.query(
      "update shared_module_version set number = ? where module_id = ? and number = 1",
      ...[MostVersions + 5, first],
    );
    await fade.query(
      `insert into shared_module_version
        (module_id, number, name, author_name, about, tags, state, sent_at)
       with recursive counting (at) as (
         select 1000 union all select at + 1 from counting where at < ?
       )
       select ?, at, 'a', 'a', 'a', '[]', 'replaced', 0 from counting`,
      ...[1000 + MostVersions, first],
    );
    expect(await send(first)).toEqual(Result.fail("SharesTooMany"));
  });
});

describe("what is sent", () => {
  it("has words", async () => {
    const isWords = Schema.is(WordsSchema);
    await fc.assert(
      fc.property(words, (words) => {
        expect(isWords(words)).toBe(true);
        expect(isWords({ ...words, tags: [] })).toBe(false);
        expect(isWords({ ...words, name: ` ${words.name}` })).toBe(false);
      }),
    );
  });

  it("has settings that Fade has, or nothing of it is kept", async () => {
    const wrong = fc.oneof(
      amount.map((contrast) => ({ light: { contrast: contrast + 3 } })),
      amount.map((contrast) => ({ someonesOwn: { contrast } })),
      fc.constant({}),
    );
    await fade.query("delete from shared_module");
    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        words,
        wrong,
        async (module, words, modules) => {
          const content = { _tag: "preset", modules } as const;
          const sent = sendVersion(fade.db, people[0]!.user, {
            ...{ module, words, content },
          });
          expect(await run(sent)).toEqual(Result.fail("UnfitSettings"));
        },
      ),
      { numRuns: 20 },
    );
    const { results } = await fade.query(
      "select count(*) as count from shared_module",
    );
    expect(results).toEqual([{ count: 0 }]);
  });
});
