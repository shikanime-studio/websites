import type { Details } from "@shikanime-studio/transfert-sdk/details";
import type { Schema } from "../schema";
import { readdirSync, readFileSync } from "node:fs";
import { LifetimesInDays } from "@shikanime-studio/transfert-sdk/details";
import { newTransferId } from "@shikanime-studio/transfert-sdk/transfer";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { getPlatformProxy } from "wrangler";
import { transfers } from "../schema";
import { removeTransfers } from "./remove-transfers";
import {
  changeTransfer,
  countDownload,
  fileId,
  findTransfer,
  seeDownloads,
  sentTransfers,
  takeTransfer,
} from "./transfer-store";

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
    `select position from transfer_file
       join transfer on transfer.id = transfer_id where user_id = ?`,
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
/** The files of all the tests are in one place. */
const mostOfAll = Number.MAX_SAFE_INTEGER;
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
          const ask = { id, files, most, mostOfAll };
          const first = await takeTransfer(store, sender, ask);
          expect(first).toMatchObject({ id, arrived: [] });
          const arrived = [...files.keys()].filter((at) => isThere[at]);
          for (const position of arrived) {
            await store.bucket.put(fileId(id, position), "contents");
          }
          // It is the same link, which ends at the same time.
          expect(await takeTransfer(store, sender, ask)).toEqual(
            Object.assign({}, first, { arrived }),
          );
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
          await takeTransfer(store, sender, { id, files, most, mostOfAll });
          const asked = isSameSender
            ? takeTransfer(store, sender, {
                id,
                files: others,
                most,
                mostOfAll,
              })
            : takeTransfer(store, await newPerson(), {
                id,
                files,
                most,
                mostOfAll,
              });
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
          const taken = await takeTransfer(store, sender, {
            ...{ id, files, most, mostOfAll },
          });
          expect(taken).toEqual(
            over > 0
              ? "full"
              : { id, arrived: [], expiresAt: expect.any(Date) },
          );
        },
      ),
      runs,
    );
  });
});

const text = fc.string({ maxLength: 40 });
const details = fc.record({
  title: text,
  message: text,
  password: fc.constant(null),
  days: fc.constantFrom(...LifetimesInDays),
});
const day = 24 * 60 * 60 * 1000;

/** A link of someone new, and who that is. */
async function newLink(
  id: string,
  files: readonly { filename: string; size: number }[],
  said?: Details,
) {
  const [store, sender] = [storeOf(), await newPerson()];
  await takeTransfer(store, sender, {
    id,
    files,
    details: said,
    most: 1e9,
    mostOfAll,
  });
  return { store, sender };
}

describe("a link", () => {
  it("has the files in their order, and what was said of them", async () => {
    await fc.assert(
      fc.asyncProperty(id, files, details, async (id, files, said) => {
        const before = Date.now();
        const { store, sender } = await newLink(id, files, said);
        const found = await findTransfer(store.db, id);
        expect(
          found?.files.map(({ filename, sizeBytes: size }) => ({
            filename,
            size,
          })),
        ).toEqual(files);
        expect(found?.transfer).toMatchObject({
          title: said.title || null,
          message: said.message || null,
          passwordHash: null,
        });
        const lasts = found!.transfer.expiresAt.getTime() - before;
        // Times are kept in whole seconds.
        expect(Math.abs(lasts - said.days * day)).toBeLessThan(30_000);

        const [sent, ...others] = await sentTransfers(store.db, sender);
        expect(others).toEqual([]);
        expect(sent).toMatchObject({
          transfer: { id },
          filename: files[0]!.filename,
          fileCount: files.length,
          sizeBytes: files.reduce((sum, { size }) => sum + size, 0),
        });
      }),
      runs,
    );
  });

  it("changes in what was asked for, and only for its sender", async () => {
    const change = fc.record(
      {
        title: text,
        message: text,
        days: fc.constantFrom(...LifetimesInDays),
      },
      { requiredKeys: [] },
    );
    await fc.assert(
      fc.asyncProperty(
        ...[id, files, details, change, fc.boolean()],
        async (id, files, said, change, isMine) => {
          const { store, sender } = await newLink(id, files, said);
          const before = await findTransfer(store.db, id);
          const who = isMine ? sender : await newPerson();
          expect(await changeTransfer(store.db, who, id, change)).toBe(isMine);
          const after = await findTransfer(store.db, id);
          if (!isMine) {
            expect(after).toEqual(before);
            return;
          }
          const { title, message, days } = { ...said, ...change };
          expect(after?.files).toEqual(before?.files);
          expect(after?.transfer).toMatchObject({
            title: title || null,
            message: message || null,
          });
          const lasts = after!.transfer.expiresAt.getTime() - Date.now();
          expect(Math.abs(lasts - days * day)).toBeLessThan(30_000);
        },
      ),
      runs,
    );
  });

  it("goes with its contents once it is over, when another is made", async () => {
    await fc.assert(
      fc.asyncProperty(id, id, files, async (id, next, files) => {
        fc.pre(id !== next);
        const { store, sender } = await newLink(id, files);
        await store.bucket.put(fileId(id, 0), "contents");
        await platform.env.DB.prepare(
          "update transfer set expires_at = 1 where id = ?",
        )
          .bind(id)
          .run();
        expect(await findTransfer(store.db, id)).toBeNull();
        expect(await sentTransfers(store.db, sender)).toEqual([]);
        expect(await changeTransfer(store.db, sender, id, { days: 7 })).toBe(
          false,
        );
        await takeTransfer(store, sender, {
          id: next,
          files,
          most: 1e9,
          mostOfAll,
        });
        expect(await store.bucket.head(fileId(id, 0))).toBeNull();
        expect(await rowsOf(sender)).toBe(files.length);
        await removeTransfers(store, eq(transfers.id, next));
        expect(await rowsOf(sender)).toBe(0);
      }),
      runs,
    );
  });

  it("counts downloads, and those that its sender has yet to see", async () => {
    await fc.assert(
      fc.asyncProperty(
        ...[id, files, fc.nat(4), fc.nat(4)],
        async (id, files, before, after) => {
          const { store, sender } = await newLink(id, files);
          for (let at = 0; at < before; at++) {
            expect(await countDownload(store.db, id)).toBe(at);
          }
          await seeDownloads(store.db, sender);
          for (let at = 0; at < after; at++) await countDownload(store.db, id);
          const [sent] = await sentTransfers(store.db, sender);
          expect(sent?.transfer).toMatchObject({
            downloadCount: before + after,
            downloadSeenCount: before,
          });
        },
      ),
      runs,
    );
  });
});
