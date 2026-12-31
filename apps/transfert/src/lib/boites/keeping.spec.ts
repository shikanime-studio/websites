import type { Platform } from "../../testings/platform";
import { randomTransferId } from "@shikanime-studio/transfert-sdk/transfer";
import { eq } from "drizzle-orm";
import { Effect } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { transfers } from "../../schema";
import { TestBoites } from "../../testings/boites";
import { newPerson, startPlatform, storesOf } from "../../testings/platform";
import { removeTransfers } from "../remove-transfers";
import { clearExpired } from "../studio-room";
import { findTransfer, takeTransfer } from "../transfer-store";
import { addressesIn, keepBehind } from "./keeping";

// On a database and a bucket that are Cloudflare's own, run here.
vi.setConfig({ testTimeout: 60_000 });

let platform: Platform;
beforeAll(async () => {
  platform = await startPlatform();
}, 60_000);
afterAll(() => platform.dispose());

const Site = "https://boites.test";
const size = fc.integer({ min: 1, max: 1000 });
const file = fc.record({
  filename: fc.stringMatching(/^[a-z]{1,8}\.jpg$/),
  size,
  /** Where it is, and whether it is still as it was when it was chosen. */
  place: fc.constantFrom("device", "boites", "boites", "changed", "gone"),
});
type Chosen = typeof file extends fc.Arbitrary<infer A> ? A : never;

/** A link to these files, and the Boites of who sends them. */
async function send(chosen: readonly Chosen[]) {
  const files = chosen.map(({ filename, size, place }) => ({
    ...{ filename, size, place },
    revision: place === "device" ? undefined : crypto.randomUUID(),
  }));
  const boites = new TestBoites(
    new Map(
      files.flatMap(({ revision, size, place }) =>
        revision === undefined || place === "gone"
          ? []
          : [[revision, place === "changed" ? size + 1 : size]],
      ),
    ),
  );
  const stores = { ...storesOf(platform), letGo: boites.letGo };
  const id = randomTransferId();
  const { id: person } = await newPerson(platform);
  const onDevice = files.filter(({ place }) => place === "device");
  // Room for what comes from the device, and not for one byte more.
  const most = onDevice.reduce((sum, { size }) => sum + size, 0);
  const taken = await takeTransfer(stores, person, {
    ...{ id, files, most, mostOfAll: Number.MAX_SAFE_INTEGER },
  });
  expect(taken).toMatchObject({ id });
  const link = await findTransfer(stores.db, id);
  if (!link) throw new Error("There is no link");
  const keep = () =>
    Effect.runPromise(
      keepBehind(stores.db, link).pipe(
        Effect.provide(boites.layer),
        Effect.match({
          onSuccess: (positions) => positions,
          onFailure: ({ _tag }) => _tag,
        }),
      ),
    );
  return { ...{ id, files, link, boites, stores, keep } };
}

it("keeps what is in Boites as it was chosen, or says that it changed", () =>
  fc.assert(
    fc.asyncProperty(
      fc.array(file, { minLength: 1, maxLength: 20 }),
      async (chosen) => {
        const { files, boites, link, stores, keep } = await send(chosen);
        const there = files.filter(({ place }) => place !== "device");
        const isRight = there.every(({ place }) => place === "boites");
        const expected = isRight
          ? files.flatMap(({ place }, at) => (place === "device" ? [] : [at]))
          : "NotFound";
        expect(await keep()).toEqual(expected);
        // Asked again, as when the answer got lost.
        expect(await keep()).toEqual(expected);
        expect(boites.kept.size).toBeLessThanOrEqual(1);
        if (!isRight || there.length === 0) return;

        const addressOf = await Effect.runPromise(
          addressesIn(stores.db, Site, link.transfer.id).pipe(
            Effect.provide(boites.layer),
          ),
        );
        for (const { objectKey, filename, storedIn } of link.files) {
          if (storedIn === "bucket") continue;
          const address = new URL(addressOf({ filename, objectKey }, "save"));
          expect(address.origin).toBe(Site);
          expect(address.pathname.endsWith(`/${objectKey}`)).toBe(true);
          expect(address.searchParams.get("name")).toBe(filename);
        }
      },
    ),
    { numRuns: 25 },
  ));

it("ends a link at once, and lets go of its files once Boites answers", () =>
  fc.assert(
    fc.asyncProperty(
      fc.array(
        file.map((one) => ({ ...one, place: "boites" as const })),
        { minLength: 1, maxLength: 5 },
      ),
      fc.boolean(),
      async (chosen, isAway) => {
        const { id, boites, stores, keep } = await send(chosen);
        await keep();
        boites.isAway = isAway;
        await removeTransfers(stores, eq(transfers.id, id));
        expect(await findTransfer(stores.db, id)).toBeNull();
        expect(boites.kept.size).toBe(isAway ? 1 : 0);
        boites.isAway = false;
        await clearExpired(stores);
        expect(boites.kept.size).toBe(0);
        const left = stores.db.select().from(transfers);
        expect(await left.where(eq(transfers.id, id))).toEqual([]);
      },
    ),
    { numRuns: 15 },
  ));
