import type { Schema } from "../schema";
import { readdirSync, readFileSync } from "node:fs";
import { drizzle } from "drizzle-orm/d1";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { getPlatformProxy } from "wrangler";
import { fileId, takeTransfer } from "./transfer-store";
import { newTransferId } from "./transfert";

// Each run goes to a real database and bucket, which are Cloudflare's own.
vi.setConfig({ testTimeout: 30_000 });
const runs = { numRuns: 25 };

type Env = Pick<Cloudflare.Env, "DB" | "BUCKET">;
let platform: Awaited<ReturnType<typeof getPlatformProxy<Env>>>;

beforeAll(async () => {
  platform = await getPlatformProxy<Env>({ persist: false });
  const folder = new URL("../../migrations/", import.meta.url);
  const files = readdirSync(folder).filter((name) => name.endsWith(".sql"));
  for (const name of files.sort()) {
    const statements = readFileSync(new URL(name, folder), "utf8")
      .split("--> statement-breakpoint")
      .map((statement) => platform.env.DB.prepare(statement));
    await platform.env.DB.batch(statements);
  }
}, 60_000);
afterAll(() => platform.dispose());

const storeOf = () => ({
  db: drizzle<Schema>(platform.env.DB),
  bucket: platform.env.BUCKET,
});

let people = 0;
async function newPerson(): Promise<string> {
  const id = `sender-${String(people++)}`;
  await platform.env.DB.prepare(
    "insert into user (id, name, email, email_verified, created_at, updated_at) values (?, ?, ?, 1, 0, 0)",
  )
    .bind(id, id, `${id}@transfert.test`)
    .run();
  return id;
}

const rowsOf = async (userId: string) => {
  const { results } = await platform.env.DB.prepare(
    "select id from transfer where user_id = ?",
  )
    .bind(userId)
    .all();
  return results.length;
};

const id = fc
  .uint8Array({ minLength: 10, maxLength: 10 })
  .map((bytes) => newTransferId(() => bytes));
const file = fc.record({
  filename: fc.stringMatching(/^[a-z]{1,8}\.jpg$/),
  size: fc.integer({ min: 1, max: 1000 }),
});
/** Room for all of them. */
const most = 12 * 1000;
const files = fc.array(file, { minLength: 1, maxLength: 12 });

describe("takeTransfer", () => {
  it("makes one link when asked twice, and says what arrived", async () => {
    await fc.assert(
      fc.asyncProperty(
        id,
        files,
        fc.array(fc.boolean(), { minLength: 12, maxLength: 12 }),
        async (id, files, isThere) => {
          const [store, sender] = [storeOf(), await newPerson()];
          expect(
            await takeTransfer(store, sender, { id, files, most }),
          ).toEqual({
            id,
            arrived: [],
          });
          const arrived = [...files.keys()].filter((at) => isThere[at]);
          for (const position of arrived) {
            await store.bucket.put(fileId(id, position), "contents");
          }
          expect(
            await takeTransfer(store, sender, { id, files, most }),
          ).toEqual({
            id,
            arrived,
          });
          expect(await rowsOf(sender)).toBe(files.length);
        },
      ),
      runs,
    );
  });

  it("gives nobody a link that has other files, or another sender", async () => {
    await fc.assert(
      fc.asyncProperty(
        id,
        files,
        files,
        fc.boolean(),
        async (id, files, others, isSameSender) => {
          fc.pre(JSON.stringify(files) !== JSON.stringify(others));
          const [store, sender] = [storeOf(), await newPerson()];
          await takeTransfer(store, sender, { id, files, most });
          const asked = isSameSender
            ? takeTransfer(store, sender, { id, files: others, most })
            : takeTransfer(store, await newPerson(), { id, files, most });
          expect(await asked).toBe("taken");
          expect(await rowsOf(sender)).toBe(files.length);
        },
      ),
      runs,
    );
  });

  it("takes no more than there is room for", async () => {
    await fc.assert(
      fc.asyncProperty(
        id,
        fc.integer({ min: 0, max: 2 ** 40 }),
        fc.integer({ min: -2, max: 2 }),
        async (id, most, over) => {
          fc.pre(most + over > 0);
          const [store, sender] = [storeOf(), await newPerson()];
          const files = [{ filename: "a", size: most + over }];
          const taken = await takeTransfer(store, sender, { id, files, most });
          expect(taken).toEqual(over > 0 ? "full" : { id, arrived: [] });
        },
      ),
      runs,
    );
  });
});
