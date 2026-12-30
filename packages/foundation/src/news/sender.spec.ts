// @vitest-environment node
import type { ToldNews } from "./news";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { Effect, Layer, Schema } from "effect";
import { TestClock } from "effect/testing";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { CurrentUser, SignedIn } from "../auth/session";
import {
  CallingApp,
  FromApp,
  mostPeople,
  newsGroup,
  newsPath,
  NewsWordsSchema,
  NotAnApp,
} from "./news";
import { newsScope } from "./scope";
import { newsSender, newsWords } from "./sender";

const line = fc.string({ minLength: 1, maxLength: 600 });
const said = fc.record({ title: line, body: line });

const news: fc.Arbitrary<ToldNews> = fc.record({
  words: said.map((words) => newsWords(() => words)),
  path: fc.constant("/"),
  key: fc.string({ minLength: 1, maxLength: 200 }),
  replaces: fc.boolean(),
});
const people = fc.array(fc.uuid(), { maxLength: 3 * mostPeople });
const client = {
  accountsSite: "https://accounts.test",
  clientId: "sorties",
  clientSecret: "secret",
};

/** Accounts, which gives tokens for an hour, and fails as often as told. */
function accounts(faults: Array<"token" | "call"> = []) {
  const told: Array<{ to: readonly string[]; key: string }> = [];
  const given = new Set<string>();
  const failsNow = (step: "token" | "call") =>
    faults[0] === step && Boolean(faults.shift());
  const fromApp = Layer.succeed(
    FromApp,
    (call, { headers: { authorization } }) =>
      given.has(authorization ?? "")
        ? Effect.provideService(call, CallingApp, "sorties")
        : Effect.fail(new NotAnApp()),
  );
  const nobody = Layer.succeed(SignedIn, (call) =>
    Effect.provideService(call, CurrentUser, {
      id: "nobody",
      name: "",
      email: "",
      image: null,
    }),
  );
  const handlers = newsGroup.toLayer({
    getNews: () => Effect.succeed({ email: "", items: [], muted: [] }),
    readNews: () => Effect.void,
    switchNews: () => Effect.void,
    tellNews: ({ to, key }) =>
      Effect.sync(() => {
        told.push({ to, key });
      }),
  });
  const send: typeof fetch = async (input, init) => {
    const request = new Request(input, init);
    if (request.url.startsWith(`${client.accountsSite}${newsPath}`)) {
      return failsNow("call")
        ? new Response(null, { status: 503 })
        : answerRpc(
            newsGroup,
            Layer.mergeAll(handlers, fromApp, nobody),
            request,
          );
    }
    if (failsNow("token")) return new Response("away", { status: 503 });
    expect(request.url).toBe(`${client.accountsSite}/api/auth/oauth2/token`);
    expect(
      Object.fromEntries(new URLSearchParams(await request.text())),
    ).toEqual({
      grant_type: "client_credentials",
      client_id: client.clientId,
      client_secret: client.clientSecret,
      scope: newsScope,
    });
    const token = crypto.randomUUID();
    given.add(`Bearer ${token}`);
    return Response.json({ access_token: token, expires_in: 3600 });
  };
  return { given, send, told };
}

const run = <A, E>(effect: Effect.Effect<A, E>) =>
  Effect.runPromise(effect.pipe(Effect.provide(TestClock.layer())));

describe("telling people something", () => {
  it("reaches each once, however many there are", async () => {
    await fc.assert(
      fc.asyncProperty(people, news, async (to, news) => {
        const { send, told } = accounts();
        await run(newsSender(client, send)([...to, ...to], news));
        expect(told.flatMap(({ to }) => to)).toEqual([...new Set(to)]);
        expect(told.every(({ key }) => key === news.key)).toBe(true);
      }),
      { numRuns: 30 },
    );
  });

  it("asks for a token only when the last one is over", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.integer({ min: 0, max: 5000 }), { maxLength: 8 }),
        news,
        async (waits, news) => {
          const { given, send, told } = accounts();
          const tell = newsSender(client, send);
          let askedAt = -Infinity;
          let now = 0;
          let tokens = 0;
          await run(
            Effect.gen(function* () {
              for (const seconds of waits) {
                yield* TestClock.adjust(seconds * 1000);
                now += seconds;
                // A minute before its hour is over.
                if (now >= askedAt + 3540) {
                  askedAt = now;
                  tokens += 1;
                }
                yield* tell(["someone"], news);
              }
            }),
          );
          expect(given.size).toBe(tokens);
          expect(told).toHaveLength(waits.length);
        },
      ),
      { numRuns: 30 },
    );
  });

  it("tries again twice, and never fails what caused it", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.constantFrom("token" as const, "call" as const), {
          maxLength: 5,
        }),
        news,
        async (faults, news) => {
          const { send, told } = accounts([...faults]);
          await run(newsSender(client, send)(["someone"], news));
          expect(told).toHaveLength(faults.length <= 2 ? 1 : 0);
        },
      ),
      { numRuns: 30 },
    );
  });
});

describe("the words of news", () => {
  it("fit, however long the names in them are", async () => {
    await fc.assert(
      fc.property(fc.record({ en: said, fr: said, ja: said }), (written) => {
        const words = newsWords((language) => written[language]);
        expect(Schema.is(NewsWordsSchema)(words)).toBe(true);
        for (const language of ["en", "fr", "ja"] as const) {
          const { title } = words[language];
          expect(
            written[language].title.startsWith(title.replace(/…$/, "")),
          ).toBe(true);
        }
      }),
    );
  });
});
