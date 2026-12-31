import type { Platform } from "../../testings/platform";
import { limits } from "@shikanime-studio/flags/plans";
import { randomTransferId } from "@shikanime-studio/transfert-sdk/transfer";
import { Effect } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  inAccounts,
  newPerson,
  startPlatform,
  storesOf,
} from "../../testings/platform";
import { takeTransfer } from "../transfer-store";
import { usesOf } from "./uses";

// On a database and a bucket that are Cloudflare's own, run here.
vi.setConfig({ testTimeout: 60_000 });

let platform: Platform;
beforeAll(async () => {
  platform = await startPlatform();
}, 60_000);
afterAll(() => platform.dispose());

const files = () => storesOf(platform);
const ask = (person: string) =>
  Effect.runPromise(
    usesOf(
      {
        db: files().db,
        mostOf: (_, limit) => Effect.succeed(limits[limit].standard),
      },
      inAccounts(person),
    ),
  );
const links = (used: number) => ({
  _tag: "Limited",
  limit: "transferBytes",
  used,
  most: limits.transferBytes.standard,
});

describe("what someone uses", () => {
  it("is what is behind their own links that still work", async () => {
    const { id: other } = await newPerson(platform);
    const sizes = fc.array(fc.integer({ min: 1, max: 1000 }), { maxLength: 3 });
    await fc.assert(
      fc.asyncProperty(sizes, sizes, async (live, old) => {
        const { id: person } = await newPerson(platform);
        const send = async (who: string, size: number) => {
          const id = randomTransferId();
          await takeTransfer(files(), who, {
            ...{ id, files: [{ filename: "a", size }] },
            ...{ most: 1e9, mostOfAll: 1e9 },
          });
          return id;
        };
        for (const size of live) await send(person, size);
        await send(other, 1);
        for (const size of old) {
          await platform.env.DB.prepare(
            "update transfer set expires_at = 0 where id = ?",
          )
            .bind(await send(person, size))
            .run();
        }
        const used = live.reduce((sum, size) => sum + size, 0);
        expect(await ask(person)).toEqual([links(used)]);
      }),
      { numRuns: 15 },
    );
  });

  it("is nothing for who never came here", async () => {
    expect(await ask(crypto.randomUUID())).toEqual([links(0)]);
  });
});
