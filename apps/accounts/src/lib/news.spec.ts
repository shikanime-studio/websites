// @vitest-environment node
import type { NewsApp, NewsWords } from "@shikanime-studio/accounts-sdk/news";
import { Buffer } from "node:buffer";
import { newsApps } from "@shikanime-studio/accounts-sdk/news";
import { newsScope } from "@shikanime-studio/accounts-sdk/scopes";
import { accessScopes } from "@shikanime-studio/sdk/scopes";
import { eq, sql } from "drizzle-orm";
import { Duration } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  news,
  oauthAccessTokens,
  oauthClients,
  oauthConsents,
  users,
} from "../schema";
import { openDatabase } from "../testings/database";
import { addPeople, dates, start as made } from "../testings/people";
import {
  appOf,
  newsOf,
  readNews,
  switchNews,
  tellHolder,
  tellNews,
} from "./news";

const apps = ["sorties", "transfert"] as const satisfies NewsApp[];
const people = ["ann", "ben", "cho"] as const;
type Person = (typeof people)[number];

const start = made.getTime();

/** Whom an app may use the account of, and whether it opens Transfert too. */
type Consents = ReadonlyArray<readonly [Person, NewsApp, boolean]>;

/** Accounts, with people who let some of the apps use their account. */
async function accountsWith(consents: Consents) {
  const db = openDatabase();
  await addPeople(db, people);
  await db.insert(oauthClients).values(
    [...apps, "fade"].map((app) => ({
      id: app,
      clientId: app,
      redirectUris: [],
    })),
  );
  for (const [at, [userId, clientId, opensTransfert]] of consents.entries()) {
    await db.insert(oauthConsents).values({
      id: String(at),
      userId,
      clientId,
      scopes: opensTransfert ? ["openid", accessScopes.transfert] : ["openid"],
      ...dates,
    });
  }
  return db;
}

const app = fc.constantFrom(...apps);
const person = fc.constantFrom(...people);
const line = fc.string({ minLength: 1, maxLength: 20 });
const words: fc.Arbitrary<NewsWords> = fc
  .record({ title: line, body: line })
  .map((said) => ({ en: said, fr: said, ja: said }));
const consents: fc.Arbitrary<Consents> = fc.array(
  fc.tuple(person, app, fc.boolean()),
  { maxLength: 8 },
);

const step = fc.oneof(
  {
    weight: 4,
    arbitrary: fc.record({
      do: fc.constant("tell" as const),
      app,
      to: fc.array(fc.oneof(person, fc.uuid()), { maxLength: 5 }),
      words,
      path: fc.webPath().map((path) => `/${path.replace(/^\/+/, "")}`),
      key: fc.constantFrom("date/1", "date/2", "files/1"),
      replaces: fc.boolean(),
    }),
  },
  {
    weight: 2,
    arbitrary: fc.record({
      do: fc.constant("read" as const),
      person,
      // Someone else's news too: it has to stay as it is.
      ofWhom: person,
      most: fc.nat({ max: 3 }),
    }),
  },
  {
    weight: 1,
    arbitrary: fc.record({
      do: fc.constant("mute" as const),
      person,
      app,
      state: fc.constantFrom("on" as const, "muted" as const),
    }),
  },
);

const second = 1000;
const keptFor = 90 * 24 * 60 * 60 * second;

/** Room for all that is told below, for as long as `kept`. */
const at = (now: Date, kept = keptFor) => ({
  now,
  keptFor: Duration.millis(kept),
  mostShown: 100,
});

/** The database keeps whole seconds. */
const seconds = (min: number, max: number) =>
  fc.integer({ min, max }).map((count) => count * second);

interface Kept {
  app: NewsApp;
  key: string;
  words: NewsWords;
  path: string;
  toldAt: number;
  state: "new" | "read";
}

describe("the news that Accounts keeps", () => {
  it("is erased once it is old, also of who is told nothing any more", async () => {
    await fc.assert(
      fc.asyncProperty(
        words,
        seconds(1, 1_000_000),
        seconds(0, 2_000_000),
        async (words, kept, wait) => {
          const db = await accountsWith([
            ["ann", "sorties", false],
            ["ben", "sorties", false],
          ]);
          const told = { words, path: "/", key: "date/1", replaces: true };
          const later = new Date(start + wait);
          await tellNews(
            db,
            "sorties",
            { ...told, to: ["ann"] },
            at(new Date(start), kept),
          );
          await tellNews(
            db,
            "sorties",
            { ...told, to: ["ben"] },
            at(later, kept),
          );
          const rows = await db.select({ userId: news.userId }).from(news);
          expect(rows.map(({ userId }) => userId).sort()).toEqual(
            wait > kept ? ["ben"] : ["ann", "ben"],
          );
        },
      ),
      { numRuns: 20 },
    );
  });

  it("is what the apps told, for who allowed them and did not mute them", async () => {
    await fc.assert(
      fc.asyncProperty(
        consents,
        fc.array(fc.tuple(seconds(1, 50 * 24 * 60 * 60), step), {
          maxLength: 25,
        }),
        async (consents, steps) => {
          const db = await accountsWith(consents);
          const kept: Record<Person, Kept[]> = { ann: [], ben: [], cho: [] };
          const muted: Record<Person, Set<NewsApp>> = {
            ann: new Set(),
            ben: new Set(),
            cho: new Set(),
          };
          let now = start;
          for (const [wait, each] of steps) {
            now += wait;
            const today = new Date(now);
            // Old news is gone, whoever it was for.
            for (const one of people) {
              kept[one] = kept[one].filter(
                ({ toldAt }) => toldAt >= now - keptFor,
              );
            }
            if (each.do === "mute") {
              const { person, app, state } = each;
              await switchNews(db, person, app, state);
              if (state === "muted") muted[person].add(app);
              else muted[person].delete(app);
            } else if (each.do === "read") {
              const { person, ofWhom, most } = each;
              const { items } = await newsOf(db, ofWhom, at(today));
              const read = items.slice(0, most);
              await readNews(
                db,
                person,
                read.map(({ id }) => id),
                today,
              );
              if (person === ofWhom) {
                const times = read.map(({ toldAt }) => toldAt);
                kept[person] = kept[person].map((one) => ({
                  ...one,
                  state: times.includes(one.toldAt) ? "read" : one.state,
                }));
              }
            } else {
              const { app, to, words, path, key, replaces } = each;
              await tellNews(
                db,
                app,
                { to, words, path, key, replaces },
                at(today),
              );
              for (const one of people) {
                if (!to.includes(one)) continue;
                const isTold =
                  consents.some(
                    ([who, client, opensTransfert]) =>
                      who === one &&
                      (client === app ||
                        (opensTransfert && app === "transfert")),
                  ) && !muted[one].has(app);
                const isSame = (it: Kept) => it.app === app && it.key === key;
                if (isTold && (replaces || !kept[one].some(isSame))) {
                  kept[one] = [
                    { app, key, words, path, toldAt: now, state: "new" },
                    ...kept[one].filter((it) => !isSame(it)),
                  ];
                }
              }
            }
          }
          for (const one of people) {
            const found = await newsOf(db, one, at(new Date(now)));
            expect(found.email).toBe(`${one}@example.com`);
            expect([...found.muted].sort()).toEqual([...muted[one]].sort());
            expect(found.items).toEqual(
              kept[one].map(({ key: _, ...rest }) => ({
                ...rest,
                id: expect.any(String) as string,
              })),
            );
          }
        },
      ),
      { numRuns: 60 },
    );
  });

  it("is shown the newest first, and no more than a page holds", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.nat(12),
        fc.integer({ min: 1, max: 12 }),
        words,
        async (count, mostShown, words) => {
          const db = await accountsWith([["ann", "sorties", false]]);
          for (let nth = 0; nth < count; nth += 1) {
            await tellNews(
              db,
              "sorties",
              { to: ["ann"], words, path: "/", key: `${nth}`, replaces: false },
              at(new Date(start + nth * second)),
            );
          }
          const { items } = await newsOf(db, "ann", {
            ...at(new Date(start + count * second)),
            mostShown,
          });
          expect(items.map(({ toldAt }) => (toldAt - start) / second)).toEqual(
            Array.from({ length: count }, (_, at) => count - 1 - at).slice(
              0,
              mostShown,
            ),
          );
        },
      ),
      { numRuns: 20 },
    );
  });
});

describe("news for who has a handle", () => {
  it("reaches them alone, once, unless they are banned or muted it", async () => {
    await fc.assert(
      fc.asyncProperty(
        consents,
        app,
        words,
        fc.constantFrom("mika", "ren", "yu"),
        fc.record({ isMuted: fc.boolean(), isBanned: fc.boolean() }),
        async (consents, app, words, handle, { isMuted, isBanned }) => {
          const db = await accountsWith(consents);
          await db
            .update(users)
            .set({ username: "mika", banned: isBanned })
            .where(eq(users.id, "ann"));
          await db
            .update(users)
            .set({ username: "ren" })
            .where(eq(users.id, "ben"));
          if (isMuted) await switchNews(db, "ann", app, "muted");
          const said = { words, path: "/t/a", key: "sent/a", replaces: false };
          const tell = () =>
            tellHolder(db, app, { ...said, handle }, at(new Date(start)));

          const isAnn = handle === "mika";
          const outcome =
            handle === "yu" || (isAnn && isBanned)
              ? "nobody"
              : isAnn && isMuted
                ? "muted"
                : "told";
          const first = await tell();
          expect(first.outcome).toBe(outcome);
          const holder = isAnn ? "ann" : "ben";
          expect(first.arrived.map(({ userId }) => userId)).toEqual(
            outcome === "told" ? [holder] : [],
          );
          // Again it says the same, and is no news.
          expect(await tell()).toEqual({ outcome, arrived: [] });
          for (const one of people) {
            const { items } = await newsOf(db, one, at(new Date(start)));
            expect(items.map(({ path }) => path)).toEqual(
              outcome === "told" && one === holder ? ["/t/a"] : [],
            );
          }
        },
      ),
      { numRuns: 40 },
    );
  });
});

const hashOf = async (token: string) =>
  Buffer.from(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token)),
  ).toString("base64url");

describe("the app that a token stands for", () => {
  it("is the one it was given to, and only with every right", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.stringMatching(/^[\w-]{8,40}$/),
        fc.constantFrom(...apps, "fade"),
        fc.integer({ min: -100, max: 100 }).filter((left) => left !== 0),
        fc.record({
          isRevoked: fc.boolean(),
          isDisabled: fc.boolean(),
          isOfSomeone: fc.boolean(),
          hasScope: fc.boolean(),
          isQuoted: fc.boolean(),
        }),
        async (token, clientId, secondsLeft, flaws) => {
          const db = await accountsWith([]);
          const now = new Date(start);
          const scopes = [flaws.hasScope ? newsScope : `${newsScope}.not`];
          await db.update(oauthClients).set({ disabled: flaws.isDisabled });
          await db.insert(oauthAccessTokens).values({
            id: "token",
            token: await hashOf(token),
            clientId,
            userId: flaws.isOfSomeone ? "ann" : null,
            expiresAt: new Date(start + secondsLeft * 1000),
            createdAt: now,
            revoked: flaws.isRevoked ? now : null,
            scopes,
          });
          if (flaws.isQuoted) {
            // As the provider writes them.
            await db.update(oauthAccessTokens).set({
              scopes: sql`${JSON.stringify(JSON.stringify(scopes))}`,
            });
          }
          const isGood =
            clientId in newsApps &&
            secondsLeft > 0 &&
            flaws.hasScope &&
            !flaws.isRevoked &&
            !flaws.isDisabled &&
            !flaws.isOfSomeone;
          expect(await appOf(db, `Bearer ${token}`, now)).toBe(
            isGood ? clientId : null,
          );
          for (const other of [undefined, "", token, `Bearer ${token}x`]) {
            expect(await appOf(db, other, now)).toBeNull();
          }
        },
      ),
    );
  });
});
