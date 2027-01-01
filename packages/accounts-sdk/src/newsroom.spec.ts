// @vitest-environment node
import type { ToldNews } from "./news";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { CurrentUser, SignedIn } from "@shikanime-studio/sdk/session";
import { Effect, Layer, Redacted, Schema } from "effect";
import { FetchHttpClient } from "effect/http";
import { TestClock } from "effect/testing";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  CallingApp,
  FromApp,
  HolderTold,
  mostPeople,
  newsPath,
  NewsRpcs,
  NewsWordsSchema,
  NotAnApp,
} from "./news";
import { layer, Newsroom, newsWords } from "./newsroom";
import { newsScope } from "./scopes";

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
  clientSecret: Effect.succeed(Redacted.make("secret")),
};

/** Accounts, which gives tokens for an hour, and fails as often as told. */
function accounts(
  faults: Array<"token" | "call"> = [],
  holder: HolderTold = "told",
) {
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
  const handlers = NewsRpcs.toLayer({
    getNews: () => Effect.succeed({ email: "", items: [], muted: [] }),
    readNews: () => Effect.void,
    switchNews: () => Effect.void,
    tellNews: ({ to, key }) =>
      Effect.sync(() => {
        told.push({ to, key });
      }),
    tellHolder: ({ handle, key }) =>
      Effect.sync(() => {
        told.push({ to: [handle], key });
        return holder;
      }),
  });
  const send: typeof fetch = async (input, init) => {
    const request = new Request(input, init);
    if (request.url.startsWith(`${client.accountsSite}${newsPath}`)) {
      return failsNow("call")
        ? new Response(null, { status: 503 })
        : answerRpc(
            NewsRpcs,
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
      client_secret: "secret",
      scope: newsScope,
    });
    const token = crypto.randomUUID();
    given.add(`Bearer ${token}`);
    return Response.json({ access_token: token, expires_in: 3600 });
  };
  return { given, send, told };
}

/** `Newsroom` stays the same one for as long as an app runs. */
const run = <A, E>(effect: Effect.Effect<A, E, Newsroom>, send: typeof fetch) =>
  Effect.runPromise(
    effect.pipe(
      Effect.provide([layer(client), TestClock.layer()]),
      Effect.provideService(FetchHttpClient.Fetch, send),
    ),
  );

const tell = (to: readonly string[], news: ToldNews) =>
  Effect.flatMap(Newsroom, (newsroom) => newsroom.tell(to, news));

describe("telling people something", () => {
  it("reaches each once, however many there are", async () => {
    await fc.assert(
      fc.asyncProperty(people, news, async (to, news) => {
        const { send, told } = accounts();
        await run(tell([...to, ...to], news), send);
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
            send,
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
          await run(tell(["someone"], news), send);
          expect(told).toHaveLength(faults.length <= 2 ? 1 : 0);
        },
      ),
      { numRuns: 30 },
    );
  });
});

describe("telling who has a handle something", () => {
  it("says what became of it, or that Accounts is away", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.constantFrom("token" as const, "call" as const), {
          maxLength: 3,
        }),
        fc.stringMatching(/^[a-z0-9-]{2,48}$/),
        fc.constantFrom(...HolderTold.literals),
        news,
        async (faults, handle, holder, news) => {
          const { send, told } = accounts([...faults], holder);
          const heard = await run(
            Effect.flatMap(Newsroom, ({ tellHolder }) =>
              tellHolder(handle, news),
            ).pipe(Effect.catchTag("AppAway", () => Effect.succeed("away"))),
            send,
          );
          // Someone waits, so it is tried once more and not longer.
          const isHeard = faults.length <= 1;
          expect(heard).toBe(isHeard ? holder : "away");
          expect(told).toEqual(
            isHeard ? [{ to: [handle], key: news.key }] : [],
          );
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
