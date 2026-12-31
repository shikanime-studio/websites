// @vitest-environment node
import type { ToldNews } from "@shikanime-studio/accounts-sdk/news";
import type {
  LivePerson,
  LivePosition,
} from "@shikanime-studio/sorties-sdk/live";
import type { Seated } from "./live-answers";
import { Effect, Fiber, Layer, Option, SubscriptionRef } from "effect";
import { WebSocketConstructor } from "effect/socket/Socket";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as schema from "../../schema";
import { openDatabase } from "../../testings/database";
import { position } from "../../testings/places";
import { usual } from "../../testings/policy";
import { socketPair } from "../../testings/sockets";
import { Teller } from "../news/news";
import { answerSocket } from "./answer-socket";
import { keepLive } from "./live-link";
import { LiveRoom, makeRoom } from "./room";

const names = ["aiko", "ren", "mika"] as const;
type Name = (typeof names)[number];
const place = { lat: 48.8584, lng: 2.2945 };

/** A sortie on some day, or on none yet: whoever shares is told of. */
async function openSortie() {
  const db = openDatabase();
  const dates = { createdAt: new Date(0), updatedAt: new Date(0) };
  await db.insert(schema.users).values(
    names.map((id) => ({
      id,
      name: id,
      email: `${id}@example.com`,
      emailVerified: true,
      ...dates,
    })),
  );
  const [sortie] = await db
    .insert(schema.sorties)
    .values({
      title: "Lantern walk",
      ledBy: "aiko",
      requestedBy: "aiko",
      shareToken: "a".repeat(24),
      locationLat: place.lat,
      locationLng: place.lng,
      startsLocal: "2030-05-04",
      ...dates,
    })
    .returning();
  if (!sortie) throw new Error("It was just made");
  return sortie;
}
const sortie = await openSortie();

const until = (what: () => boolean) =>
  Effect.gen(function* () {
    for (let tries = 0; !what(); tries += 1) {
      if (tries > 400) throw new Error("It never came to that");
      yield* Effect.sleep(5);
    }
  });

/** The server of one sortie, and the pages that people open. */
const world = Effect.gen(function* () {
  const news: { to: readonly string[]; news: ToldNews }[] = [];
  const room = yield* makeRoom({ ...usual.live, ...usual.room });
  const services = Layer.merge(
    Layer.succeed(LiveRoom, room),
    Layer.succeed(Teller, (to, told) =>
      Effect.sync(() => {
        news.push({ to, news: told });
      }),
    ),
  );
  let connections = 0;

  /** A page of someone, or of a visitor who only has the link. */
  const open = (
    name: Name | null,
    first: LivePosition | null,
    { hasStopped = false, since = 0 } = {},
  ) =>
    Effect.gen(function* () {
      const seated: Seated | null = name && {
        user: { id: name, name },
        sortie,
        others: names.filter((other) => other !== name),
      };
      let sockets: ReturnType<typeof socketPair>[] = [];
      const page = {
        people: [] as readonly LivePerson[],
        state: "Opening",
        isRefused: false,
        lose: () => {
          sockets.at(-1)?.page.lose();
          sockets = [];
        },
      };
      const connect = () => {
        const pair = socketPair();
        sockets.push(pair);
        connections += 1;
        Effect.runFork(
          answerSocket(
            pair.server,
            {
              connection: String(connections),
              seated: Effect.succeed(seated),
            },
            { ...usual.room, ...usual.page },
          ).pipe(Effect.provide(services)),
        );
        return pair.page;
      };
      const mine = yield* SubscriptionRef.make(Option.fromNullOr(first));
      const link = yield* Effect.forkChild(
        keepLive({
          ...usual.live,
          url: "ws://sorties.example",
          mine: first && mine,
          since,
          hasStopped,
          onPeople: (people) => {
            page.people = people;
          },
          onState: (state) => {
            page.state = state._tag;
          },
          onRefused: () => {
            page.isRefused = true;
          },
        }).pipe(Effect.provide(Layer.succeed(WebSocketConstructor, connect))),
      );
      yield* until(() => page.state === "Live");
      return Object.assign(page, { close: Fiber.interrupt(link) });
    });
  return { news, open };
});

const run = <A, E>(story: Effect.Effect<A, E>) => Effect.runPromise(story);

describe("the pages of one sortie", () => {
  it("all show at once where someone is, and forget it as they leave", async () => {
    await fc.assert(
      fc.asyncProperty(fc.constantFrom(...names), position, (name, position) =>
        run(
          Effect.gen(function* () {
            const { open } = yield* world;
            const visitor = yield* open(null, null);
            const friend = yield* open(name === "ren" ? "mika" : "ren", null);
            expect(visitor.people).toEqual([]);
            const sharer = yield* open(name, position);
            const pages = [visitor, friend, sharer];
            yield* until(() => pages.every(({ people }) => people.length > 0));
            for (const page of pages) {
              expect(page.people).toEqual([
                expect.objectContaining({
                  name,
                  position,
                  whose: page === sharer ? "mine" : "theirs",
                }),
              ]);
            }
            yield* sharer.close;
            yield* until(
              () => visitor.people.length + friend.people.length < 1,
            );
          }),
        ),
      ),
      { numRuns: 20 },
    );
  });

  it("keep who loses the network, and show them once when they are back", () =>
    run(
      Effect.gen(function* () {
        const { open } = yield* world;
        const visitor = yield* open(null, null);
        const sharer = yield* open("ren", { ...place, accuracy: 5 });
        yield* until(() => visitor.people.length === 1);
        const [before] = visitor.people;
        sharer.lose();
        yield* until(() => sharer.state === "Lost");
        expect(visitor.people).toHaveLength(1);
        yield* until(() => sharer.state === "Live");
        yield* until(() => visitor.people[0]?.seat !== before?.seat);
        expect(visitor.people).toHaveLength(1);
      }),
    ));

  it("forget who stopped while they had no connection", () =>
    run(
      Effect.gen(function* () {
        const { open } = yield* world;
        const visitor = yield* open(null, null);
        const sharer = yield* open("ren", { ...place, accuracy: 5 });
        yield* until(() => visitor.people.length === 1);
        sharer.lose();
        yield* sharer.close;
        expect(visitor.people).toHaveLength(1);
        yield* open("ren", null, { hasStopped: true });
        yield* until(() => visitor.people.length === 0);
      }),
    ));

  it("show nothing of a visitor who sends a position", () =>
    run(
      Effect.gen(function* () {
        const { open, news } = yield* world;
        const friend = yield* open("aiko", null);
        const visitor = yield* open(null, { ...place, accuracy: 5 });
        yield* until(() => visitor.isRefused);
        expect(visitor.state).toBe("Live");
        expect(friend.people).toEqual([]);
        expect(news).toEqual([]);
      }),
    ));
});

describe("what the others are told", () => {
  const at = { ...place, accuracy: 5 };
  const away = { ...at, lat: place.lat + 1 };

  it("is each time that someone begins to share, however often it is lost", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(...names),
        fc.boolean(),
        // How often they connect, each time that they begin.
        fc.array(fc.integer({ min: 1, max: 3 }), {
          minLength: 1,
          maxLength: 3,
        }),
        (name, isThere, begun) =>
          run(
            Effect.gen(function* () {
              const { open, news } = yield* world;
              const position = isThere ? at : away;
              for (const [since, times] of begun.entries()) {
                for (let time = 0; time < times; time += 1) {
                  const page = yield* open(name, position, { since });
                  yield* until(() => page.people.length === 1);
                  yield* page.close;
                }
                expect(news).toHaveLength(since + 1);
              }
              for (const { to, news: told } of news) {
                expect(to).toEqual(names.filter((other) => other !== name));
                expect(told.key.split("/")[0]).toBe(
                  isThere ? "arrived" : "position_shared",
                );
                expect(told.words.en.body).toBe(`${name} · ${sortie.title}`);
                // Not where they are.
                expect(JSON.stringify(told)).not.toContain(
                  String(position.lat),
                );
              }
              const keys = news.map(({ news: { key } }) => key);
              expect(new Set(keys).size).toBe(begun.length);
            }),
          ),
      ),
      { numRuns: 15 },
    );
  });

  it("is once more that they are there, after they set out", () =>
    run(
      Effect.gen(function* () {
        const { open, news } = yield* world;
        for (const position of [away, at, away, at]) {
          const page = yield* open("ren", position);
          yield* until(() => page.people.length === 1);
          yield* page.close;
        }
        const kinds = news.map(({ news: { key } }) => key.split("/")[0]);
        expect(kinds).toEqual(["position_shared", "arrived"]);
      }),
    ));
});
