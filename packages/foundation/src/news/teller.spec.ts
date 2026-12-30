// @vitest-environment node
import { DatabaseSync } from "node:sqlite";
import { sqliteTable, text } from "drizzle-orm/sqlite-core";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { Effect, Redacted } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { accountsIdsOf, newsTeller } from "./teller";

const accounts = sqliteTable("account", {
  userId: text("user_id").notNull(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
});

const link = fc.record({
  userId: fc.uuid(),
  accountId: fc.uuid(),
  providerId: fc.constantFrom("accounts", "accounts-transfert", "google"),
});
const links = fc.uniqueArray(link, {
  selector: ({ userId }) => userId,
  maxLength: 200,
});

function databaseOf(rows: ReadonlyArray<typeof accounts.$inferInsert>) {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec("CREATE TABLE account (user_id, account_id, provider_id)");
  const insert = sqlite.prepare("INSERT INTO account VALUES (?, ?, ?)");
  for (const { userId, accountId, providerId } of rows) {
    insert.run(userId, accountId, providerId);
  }
  return drizzle((query, params: string[]) => {
    // As many as D1 takes.
    expect(params.length).toBeLessThanOrEqual(100);
    const statement = sqlite.prepare(query);
    statement.setReturnArrays(true);
    return Promise.resolve({ rows: statement.all(...params) });
  });
}

describe("the people of an app, as Accounts knows them", () => {
  it("are those who came by Accounts, and no one else", async () => {
    await fc.assert(
      fc.asyncProperty(links, fc.array(fc.uuid()), async (rows, strangers) => {
        const asked = rows.filter((_, at) => at % 3 !== 0);
        const found = await accountsIdsOf(databaseOf(rows), accounts, [
          ...asked.map(({ userId }) => userId),
          ...strangers,
        ]);
        expect(found.sort()).toEqual(
          asked
            .filter(({ providerId }) => providerId === "accounts")
            .map(({ accountId }) => accountId)
            .sort(),
        );
      }),
      { numRuns: 40 },
    );
  });
});

describe("telling people of an app something", () => {
  const news = {
    words: {
      en: { title: "a", body: "b" },
      fr: { title: "a", body: "b" },
      ja: { title: "a", body: "b" },
    },
    path: "/",
    key: "a/1",
    replaces: true,
  };

  beforeAll(() => {
    vi.stubGlobal("fetch", () => Promise.reject(new Error("No network")));
  });
  afterAll(() => {
    vi.unstubAllGlobals();
  });

  it("goes on behind the answer, and never fails it", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.uuid(), { maxLength: 5 }),
        fc.constantFrom("database", "network"),
        async (people, broken) => {
          const waiting: Array<Promise<unknown>> = [];
          const tell = newsTeller({
            accounts: {
              accountsSite: "https://accounts.test",
              clientId: "sorties",
              clientSecret: Effect.succeed(Redacted.make("secret")),
            },
            connect: () => {
              if (broken === "database") throw new Error("No database");
              return databaseOf(
                people.map((id) => ({
                  userId: id,
                  accountId: id,
                  providerId: "accounts",
                })),
              );
            },
            table: accounts,
            waitUntil: (work) => waiting.push(work),
          });
          tell(people, news);
          expect(waiting).toHaveLength(people.length > 0 ? 1 : 0);
          await Promise.all(waiting);
        },
      ),
      { numRuns: 20 },
    );
  });
});
