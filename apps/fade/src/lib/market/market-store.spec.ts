// @vitest-environment node
import type {
  NewVersion,
  SentModule,
  SentPicture,
  SharedContent,
  SharedWords,
} from "@shikanime-studio/fade-sdk/shared-module";
import type { TestDatabase, TestPerson } from "../../testings/projects";
import { LookTags } from "@shikanime-studio/effects/tags";
import {
  Audiences,
  MarketSchema,
  MostPictureBytes,
  NewVersionSchema,
  WordsSchema,
} from "@shikanime-studio/fade-sdk/shared-module";
import { Effect, Result, Schema } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { usual } from "../../testings/policy";
import { openDatabase } from "../../testings/projects";
import { idOfContents } from "../backdrops/picture-contents";
import {
  acceptVersion,
  countAdded,
  dismissReports,
  leaveMarket,
  listMarket,
  listSent,
  listToReview,
  openModule,
  reportModule,
  resumeModule,
  returnVersion,
  stopModule,
} from "./market-store";
import { sendVersion } from "./send-version";
import { openPicture } from "./version-pictures";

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

/** No more than a photo would start with, and what makes each another one. */
const pictureOf = async (mark: number, size = 4): Promise<SentPicture> => {
  const contents = new Uint8Array(size);
  contents.set([0xff, 0xd8, 0xff, mark]);
  return { id: await Effect.runPromise(idOfContents(contents)), contents };
};
const drawn = await Promise.all([1, 2, 3].map((mark) => pictureOf(mark)));

const effect = fc
  .record(
    {
      ...{ _tag: fc.constant("effect" as const), source, shown },
      pictures: fc.subarray(drawn),
    },
    { requiredKeys: ["_tag", "source"] },
  )
  .map(({ pictures = [], source, ...rest }) => ({
    content: {
      ...rest,
      source: [source, ...pictures.map(({ id }) => id)].join(" "),
    },
    ...(pictures.length > 0 && { pictures }),
  }));

/** Of each module, its kind stays the same. */
const kinds = ["effect", "preset", "effect"] as const;
const sentFor = (
  at: number,
): fc.Arbitrary<Pick<NewVersion, "content" | "pictures">> =>
  kinds[at] === "effect"
    ? effect
    : amount.map((contrast) => ({
        content: { _tag: "preset", modules: { light: { contrast } } },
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
        audience: fc.constantFrom(...Audiences),
        sent: sentFor(module),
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
type State = SentModule["state"];
interface Version extends Kept {
  state: State;
}
interface Model {
  readonly owner: number;
  readonly versions: Version[];
  hasLeft: boolean;
  isStopped: boolean;
  added: number;
  reported: boolean;
}

/** The last one of a module that is in one of these states. */
const lastIn = (one: Model | undefined, ...states: readonly State[]) =>
  one?.versions.filter(({ state }) => states.includes(state)).at(-1);

const replace = ({ versions }: Model, ...states: readonly State[]) => {
  for (const one of versions) {
    if (states.includes(one.state)) one.state = "replaced";
  }
};

const isOpen = (one: Model | undefined): one is Model =>
  !!one && !one.isStopped && !one.hasLeft;

const keptOf = ({ state: _, ...kept }: Version): Kept => kept;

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

          for (const step of steps) {
            const id = ids[step.module]!;
            const one = model.get(step.module);
            switch (step._tag) {
              case "send": {
                const { words, sent, audience } = step;
                const { content } = sent;
                const answer = await run(
                  sendVersion(
                    db,
                    people[step.who]!.user,
                    { module: id, audience, words, ...sent },
                    usual.market,
                  ),
                );
                if (one && one.owner !== step.who) {
                  expect(answer).toEqual(Result.fail("SharedModuleNotFound"));
                } else if (one?.isStopped) {
                  expect(answer).toEqual(Result.fail("SharedModuleStopped"));
                } else if (
                  audience === "link" &&
                  isOpen(one) &&
                  lastIn(one, "accepted")
                ) {
                  expect(answer).toEqual(Result.fail("AlreadyOnMarket"));
                } else {
                  const next = one ?? {
                    ...{ owner: step.who, versions: [], added: 0 },
                    ...{ hasLeft: false, isStopped: false, reported: false },
                  };
                  const number = next.versions.length + 1;
                  expect(answer).toEqual(Result.succeed(number));
                  if (audience === "link") {
                    replace(next, "accepted", "linked", "returned");
                    next.hasLeft = false;
                  } else {
                    replace(next, "waiting", "returned");
                  }
                  const state = audience === "link" ? "linked" : "waiting";
                  next.versions.push({ number, words, content, state });
                  model.set(step.module, next);
                }
                break;
              }
              case "accept":
              case "return": {
                const waiting = lastIn(one, "waiting");
                const number = (waiting ?? one?.versions.at(-1))?.number ?? 1;
                const seen = { module: id, number: number - step.ago };
                const answer = await run(
                  step._tag === "accept"
                    ? acceptVersion(db, admin.user, seen)
                    : returnVersion(db, admin.user, seen, "No"),
                );
                if (!one || !waiting || step.ago > 0) {
                  expect(answer).toEqual(Result.fail("NoLongerWaiting"));
                  break;
                }
                expect(answer).toEqual(Result.succeed(undefined));
                waiting.state =
                  step._tag === "accept" ? "accepted" : "returned";
                if (step._tag === "accept") {
                  replace(one, "linked");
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
                replace(one!, "waiting", "linked");
                break;
              }
              case "add":
                await run(countAdded(db, id));
                if (isOpen(one) && lastIn(one, "accepted", "linked"))
                  one.added++;
                break;
              case "stop":
                await run(stopModule(db, admin.user, id, "Harm"));
                if (!one) break;
                one.isStopped = true;
                one.reported = false;
                replace(one, "waiting");
                break;
              case "resume":
                await run(resumeModule(db, id));
                if (one) one.isStopped = false;
                break;
              case "report": {
                const answer = await run(
                  reportModule(db, people[0]!.user, id, "Odd"),
                );
                const isThere =
                  !!one &&
                  !one.isStopped &&
                  !!lastIn(one, "accepted", "linked");
                expect(Result.isSuccess(answer)).toBe(isThere);
                if (isThere) one!.reported = true;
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
              .flatMap((one) => {
                const { module, added } = one;
                const accepted = lastIn(one, "accepted");
                return accepted ? [{ module, added, ...keptOf(accepted) }] : [];
              })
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
              .flatMap((one) => {
                const waiting = lastIn(one, "waiting");
                const before = lastIn(one, "accepted");
                return waiting
                  ? [
                      {
                        ...{ module: one.module, ...keptOf(waiting) },
                        before: before ? keptOf(before) : null,
                      },
                    ]
                  : [];
              })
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
                .map((one) => {
                  const said =
                    lastIn(one, "waiting", "returned") ?? one.versions.at(-1)!;
                  const { number, words, state } = said;
                  return {
                    ...{ module: one.module, added: one.added },
                    ...{ number, words, state },
                    stopped: one.isStopped ? "Harm" : null,
                    note: state === "returned" ? "No" : null,
                    shown: isOpen(one)
                      ? (lastIn(one, "accepted")?.number ?? null)
                      : null,
                    linked: isOpen(one)
                      ? (lastIn(one, "linked")?.number ?? null)
                      : null,
                  };
                })
                .sort(byModule),
            );
          }

          for (const one of all) {
            const opened = await run(openModule(db, one.module));
            const { module, added } = one;
            const found = isOpen(one)
              ? lastIn(one, "accepted", "linked")
              : undefined;
            expect(opened).toEqual(
              found
                ? Result.succeed({ module, added, ...found })
                : Result.fail("SharedModuleNotFound"),
            );
          }

          const named = all.flatMap(({ module, versions }) =>
            drawn
              .filter(({ id }) =>
                versions.some(
                  ({ state, content }) =>
                    state !== "replaced" &&
                    content._tag === "effect" &&
                    content.source.includes(id),
                ),
              )
              .map(({ id }) => ({ module, id })),
          );
          for (const { id, contents } of drawn) {
            const isShared = all.some(
              ({ module, isStopped }) =>
                !isStopped &&
                named.some((one) => one.module === module && one.id === id),
            );
            expect(await run(openPicture(db, id))).toEqual(
              isShared
                ? Result.succeed({ contents })
                : Result.fail("SharedModuleNotFound"),
            );
          }

          // What nobody looks at any more takes no room.
          const pictures = await fade.query(
            "select count(*) as count from shared_module_picture",
          );
          expect(pictures.results).toEqual([{ count: named.length }]);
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
        sendVersion(
          fade.db,
          people[0]!.user,
          {
            module,
            audience: "market",
            words: sample!,
            content: { _tag: "effect", source: "x" },
          },
          usual.market,
        ),
      );
    const first = crypto.randomUUID();
    await send(first);
    for (let at = 1; at < usual.market.mostShared; at++)
      await send(crypto.randomUUID());
    expect(await send(crypto.randomUUID())).toEqual(
      Result.fail("SharesTooMany"),
    );
    // The next version of one that is there needs no more room.
    expect(await send(first)).toEqual(Result.succeed(2));
    await fade.query(
      "update shared_module_version set number = ? where module_id = ? and number = 1",
      ...[usual.market.mostVersions + 5, first],
    );
    await fade.query(
      `insert into shared_module_version
        (module_id, number, name, author_name, about, tags, state, sent_at)
       with recursive counting (at) as (
         select 1000 union all select at + 1 from counting where at < ?
       )
       select ?, at, 'a', 'a', 'a', '[]', 'replaced', 0 from counting`,
      ...[1000 + usual.market.mostVersions, first],
    );
    expect(await send(first)).toEqual(Result.fail("SharesTooMany"));
  });
});

describe("the pictures of an effect", () => {
  const sending = async (
    content: SharedContent,
    pictures: readonly SentPicture[],
    module: string = crypto.randomUUID(),
  ) => {
    const [sample] = await fc.sample(words, { numRuns: 1 });
    return run(
      sendVersion(
        fade.db,
        people[0]!.user,
        { module, audience: "link", words: sample!, content, pictures },
        usual.market,
      ),
    );
  };
  const naming = (pictures: readonly SentPicture[]): SharedContent => ({
    ...{ _tag: "effect", source: pictures.map(({ id }) => id).join(" ") },
  });

  it("are pictures, under their own names, that it draws with", async () => {
    await fade.query("delete from shared_module");
    const [one, other] = [drawn[0]!, drawn[1]!];
    const text = new TextEncoder().encode("<script>");
    const page = {
      id: await Effect.runPromise(idOfContents(text)),
      contents: text,
    };
    const swapped = { ...one, contents: other.contents };
    const unfit = Result.fail("UnfitPictures");
    expect(await sending(naming([page]), [page])).toEqual(unfit);
    expect(await sending(naming([swapped]), [swapped])).toEqual(unfit);
    expect(await sending(naming([one]), [one, other])).toEqual(unfit);
    const preset: SharedContent = {
      ...{ _tag: "preset", modules: { light: { contrast: 0.5 } } },
    };
    expect(await sending(preset, [one])).toEqual(unfit);
    expect(await sending(naming([one]), [one])).toEqual(Result.succeed(1));
  });

  it("take so much room of a person at most", async () => {
    await fade.query("delete from shared_module");
    const most = Math.floor(usual.market.mostPictureBytes / MostPictureBytes);
    for (let mark = 0; mark < most; mark++) {
      const picture = await pictureOf(mark, MostPictureBytes);
      expect(await sending(naming([picture]), [picture])).toEqual(
        Result.succeed(1),
      );
    }
    const more = await pictureOf(most, MostPictureBytes);
    expect(await sending(naming([more]), [more])).toEqual(
      Result.fail("SharesTooMany"),
    );
    expect(Result.isSuccess(await sending(naming([]), []))).toBe(true);
  });
});

describe("what is sent", () => {
  it("has words", async () => {
    const isWords = Schema.is(WordsSchema);
    const isVersion = Schema.is(NewVersionSchema);
    const rest = {
      module: crypto.randomUUID(),
      content: { _tag: "effect", source: "x" },
    };
    await fc.assert(
      fc.property(words, (words) => {
        expect(isWords(words)).toBe(true);
        for (const audience of Audiences) {
          expect(isVersion({ ...rest, audience, words })).toBe(true);
          // Only the marketplace finds it by them.
          expect(
            isVersion({ ...rest, audience, words: { ...words, tags: [] } }),
          ).toBe(audience === "link");
        }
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
        fc.constantFrom(...Audiences),
        words,
        wrong,
        async (module, audience, words, modules) => {
          const content = { _tag: "preset", modules } as const;
          const sent = sendVersion(
            fade.db,
            people[0]!.user,
            { module, audience, words, content },
            usual.market,
          );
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
