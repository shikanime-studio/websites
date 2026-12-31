import type { BoxMember, May } from "@shikanime-studio/boites-sdk/people";
import type { Platform } from "../lib/boites-fixture";
import * as Files from "@shikanime-studio/boites-sdk/files";
import { isEnough } from "@shikanime-studio/boites-sdk/people";
import { AppAway } from "@shikanime-studio/sdk/ask";
import { contentsOf, Vfs } from "@shikanime-studio/vfs";
import { Context, Effect, Layer } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import {
  apiOf,
  collect,
  lasting,
  miscounted,
  newPerson,
  provideServer,
  Site,
  startPlatform,
  storeOf,
  textFile,
  tokenOf,
} from "../lib/boites-fixture";
import { clean } from "../lib/clean";

vi.setConfig({ testTimeout: 120_000 });

/** A box that its app shares with several people, who may do different things. */

let platform: Platform;
beforeAll(async () => {
  platform = await startPlatform();
}, 60_000);
afterAll(() => platform.dispose());

/** What the app says, which can change at any time. */
const members = new Map<string, BoxMember>();
const gone = new Set<string>();
const peopleOf = new Map([
  [
    "fade",
    {
      memberOf: (box: string, person: string) =>
        Effect.succeed(members.get(`${box} ${person}`) ?? null),
      gone: (boxes: readonly string[]) =>
        Effect.succeed(boxes.filter((box) => gone.has(box))),
    },
  ],
]);

const run = <A, E>(effect: Effect.Effect<A, E>) =>
  Effect.runPromise(provideServer(platform, { peopleOf })(effect));

const filesOf = (person: string, box: string) =>
  Files.layer({ site: Site, token: tokenOf(person), box }).pipe(
    Layer.build,
    Effect.map((made) => Context.get(made, Vfs)),
    lasting,
  );

const person = Effect.promise(() => newPerson(platform));

/** A new box, with its owner and one person for each of these. */
const share = Effect.fnUntraced(function* <const M extends readonly May[]>(
  ...all: M
) {
  const box = crypto.randomUUID();
  const owner = yield* person;
  members.set(`${box} ${owner}`, { owner, may: "change" });
  const people: string[] = [];
  for (const may of all) {
    // They may never have opened Boites.
    const id = crypto.randomUUID();
    members.set(`${box} ${id}`, { owner, may });
    people.push(id);
  }
  return { box, owner, people };
});

const tagOf = <A, E extends { readonly _tag: string }>(
  effect: Effect.Effect<A, E>,
) =>
  Effect.match(effect, {
    onSuccess: () => "done",
    onFailure: ({ _tag }) => _tag,
  });

it("lets each do what they may, and only their own when they add", () =>
  fc.assert(
    fc.asyncProperty(
      fc.constantFrom<May>("look", "add", "change"),
      fc.constantFrom("me", "owner", "other"),
      (may, by) =>
        run(
          Effect.gen(function* () {
            const { box, owner, people } = yield* share(may, "add");
            const [me = "", other = ""] = people;
            const mine = yield* filesOf(me, box);
            // Whoever adds first makes the box, and it is the owner's.
            const adders = { me, owner, other };
            const adder = yield* filesOf(adders[by], box);
            const canAdd = by !== "me" || isEnough(may, "add");
            const added = textFile(adder, "a", "x");
            if (!canAdd) {
              expect(yield* tagOf(added)).toBe("Denied");
              return;
            }
            const file = yield* added;
            const isFree = may === "change" || (may === "add" && by === "me");
            const lock = isFree ? {} : { isLocked: true };
            const seen = { id: file.id, name: "a", ...lock };
            expect(yield* mine.list(mine.root)).toMatchObject([seen]);
            const [listed] = yield* mine.list(mine.root);
            expect(listed?.isLocked ?? false).toBe(!isFree);
            expect(yield* mine.stat(file.id)).toEqual(listed);
            expect(yield* collect(mine.read(file.id))).toHaveLength(1);

            const api = yield* apiOf(me);
            const allowed = isFree ? "done" : "Denied";
            const over = contentsOf(new Blob(["new"]));
            expect(yield* tagOf(mine.replace(file.id, over))).toBe(allowed);
            const place = { folder: "root", name: "b" };
            const move = api.move({ box, id: file.id, ...place });
            expect(yield* tagOf(move)).toBe(allowed);
            expect(yield* tagOf(mine.makeFolder(mine.root, "Mine"))).toBe(
              isEnough(may, "add") ? "done" : "Denied",
            );
            const all = isEnough(may, "change") ? "done" : "Denied";
            expect(yield* tagOf(api.bin({ box }))).toBe(all);
            expect(yield* tagOf(api.erase({ box }))).toBe(all);
            expect(yield* tagOf(mine.remove(file.id))).toBe(allowed);
          }),
        ),
    ),
    { numRuns: 20 },
  ));

it("removes no folder in which someone else has something", () =>
  run(
    Effect.gen(function* () {
      const { box, owner, people } = yield* share("add", "add");
      const [me = "", other = ""] = people;
      const mine = yield* filesOf(me, box);
      const theirs = yield* filesOf(other, box);
      const outer = yield* mine.makeFolder(mine.root, "Outer");
      const inner = yield* mine.makeFolder(outer.id, "Inner");
      const file = yield* theirs.create({
        ...{ folder: inner.id, name: "a" },
        ...contentsOf(new Blob(["x"])),
      });
      expect(yield* tagOf(mine.remove(outer.id))).toBe("Denied");
      expect(yield* mine.list(outer.id)).toEqual([inner]);
      yield* theirs.remove(file.id);
      yield* mine.remove(outer.id);
      expect(yield* mine.list(mine.root)).toEqual([]);
      const all = yield* filesOf(owner, box);
      expect(yield* all.list(all.root)).toEqual([]);
    }),
  ));

it("goes on with an upload only for who began it, while they may add", () =>
  run(
    Effect.gen(function* () {
      const { box, people } = yield* share("add", "add");
      const [me = "", other = ""] = people;
      const mine = yield* apiOf(me);
      const theirs = yield* apiOf(other);
      const upload = { box, id: crypto.randomUUID() };
      const place = { folder: "root", name: "a" };
      const what = { kind: "create", ...place, size: 1 } as const;
      const part = { ...upload, part: 0, bytes: Uint8Array.of(1) };
      yield* mine.begin({ ...upload, what });
      expect(yield* tagOf(theirs.begin({ ...upload, what }))).toBe("Changed");
      expect(yield* tagOf(theirs.fill(part))).toBe("NotFound");
      expect(yield* tagOf(theirs.cancel(upload))).toBe("Denied");
      yield* mine.fill(part);
      expect(yield* tagOf(theirs.finish(upload))).toBe("NotFound");
      const member = members.get(`${box} ${me}`)!;
      members.set(`${box} ${me}`, { ...member, may: "look" });
      expect(yield* tagOf(mine.finish(upload))).toBe("Denied");
      members.set(`${box} ${me}`, member);
      yield* mine.finish(upload);
      members.delete(`${box} ${me}`);
      expect(yield* tagOf(mine.list({ box, id: "root" }))).toBe("Denied");
    }),
  ));

it("counts everything for the owner, and tells nobody else how much", () =>
  run(
    Effect.gen(function* () {
      const { box, owner, people } = yield* share("add");
      const [me = ""] = people;
      yield* textFile(yield* filesOf(me, box), "a", "four");
      const theirs = yield* apiOf(owner);
      expect(yield* theirs.box({ box })).toMatchObject({ id: box, used: 4 });
      const mine = yield* apiOf(me);
      expect(yield* mine.box({ box })).toMatchObject({ used: 0, quota: null });
      expect(yield* Effect.promise(() => miscounted(platform))).toEqual([]);
    }),
  ));

it("is nobody's to take, whoever knows its id", () =>
  run(
    Effect.gen(function* () {
      const { box, people } = yield* share("add");
      const [me = ""] = people;
      const stranger = yield* person;
      for (const one of [me, stranger]) {
        expect(yield* tagOf((yield* apiOf(one)).makeBox({ box }))).toBe(
          "Denied",
        );
      }
      const other = yield* apiOf(me, "sorties");
      expect(yield* tagOf(other.box({ box }))).toBe("Denied");
      // Its owner never had room here.
      const poor = yield* Effect.promise(() => newPerson(platform, "none"));
      members.set(`none ${me}`, { owner: poor, may: "add" });
      expect(yield* tagOf((yield* apiOf(me)).box({ box: "none" }))).toBe(
        "Denied",
      );
    }),
  ));

it("says that it can't be reached when the app does not answer", () =>
  Effect.runPromise(
    provideServer(platform, {
      peopleOf: new Map([
        [
          "fade",
          {
            memberOf: () => Effect.fail(new AppAway({ cause: "silent" })),
            gone: () => Effect.fail(new AppAway({ cause: "silent" })),
          },
        ],
      ]),
    })(
      Effect.gen(function* () {
        const api = yield* apiOf(yield* person);
        const box = crypto.randomUUID();
        expect(yield* tagOf(api.box({ box }))).toBe("Unavailable");
        // Their own drive needs no answer of it.
        expect(yield* tagOf(api.box({ box: "drive" }))).toBe("done");
      }),
    ),
  ));

it("puts the files of what is no more in the bin, and no others", () =>
  run(
    Effect.gen(function* () {
      const boxes = yield* Effect.all([share("add"), share("add")]);
      for (const { box, owner } of boxes) {
        yield* textFile(yield* filesOf(owner, box), "a", "x");
      }
      const [first, second] = boxes;
      gone.add(first.box);
      const cleaned = yield* clean(storeOf(platform, { peopleOf }));
      expect(cleaned.boxes).toBe(1);
      const left = yield* filesOf(first.owner, first.box);
      expect(yield* left.list(left.root)).toEqual([]);
      const there = yield* filesOf(second.owner, second.box);
      expect(yield* there.list(there.root)).toHaveLength(1);
      const { boxes: again } = yield* clean(storeOf(platform, { peopleOf }));
      expect(again).toBe(0);
    }),
  ));
