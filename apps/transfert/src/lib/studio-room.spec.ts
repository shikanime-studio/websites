import type { Schema } from "../schema";
import type { Platform } from "./platform-fixture";
import type { Stores } from "./stores";
import { randomTransferId } from "@shikanime-studio/transfert-sdk/transfer";
import { drizzle } from "drizzle-orm/d1";
import * as fc from "fast-check";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { newPerson, startPlatform } from "./platform-fixture";
import { takeTransfer } from "./transfer-store";

// On a database and a bucket that are Cloudflare's own, run here.
vi.setConfig({ testTimeout: 60_000 });

let platform: Platform;
let store: Stores;

beforeAll(async () => {
  platform = await startPlatform();
  store = {
    db: drizzle<Schema>(platform.env.DB),
    bucket: platform.env.BUCKET,
  };
}, 60_000);
afterAll(() => platform.dispose());

const clear = () => platform.env.DB.exec("delete from transfer");
beforeEach(clear);

/** Nobody here is held by what their own plan allows. */
const most = Number.MAX_SAFE_INTEGER;

const sendAs = async (person: string, size: number, mostOfAll: number) => {
  const id = randomTransferId();
  const files = [{ filename: "a", size }];
  const taken = await takeTransfer(store, person, {
    ...{ id, files, most, mostOfAll },
  });
  return typeof taken === "string" ? taken : "kept";
};

const things = fc.array(
  fc.record({
    who: fc.nat(2),
    size: fc.integer({ min: 1, max: 100 }),
  }),
  { minLength: 1, maxLength: 8 },
);

describe("the room of the whole studio", () => {
  it("is one for all links, whoever they are of", async () => {
    const people = [
      await newPerson(platform),
      await newPerson(platform),
      await newPerson(platform),
    ];
    await fc.assert(
      fc.asyncProperty(things, fc.nat(300), async (things, mostOfAll) => {
        await clear();
        let held = 0;
        for (const { who, size } of things) {
          const fits = held + size <= mostOfAll;
          expect(await sendAs(people[who]!, size, mostOfAll)).toBe(
            fits ? "kept" : "studioFull",
          );
          if (fits) held += size;
        }
      }),
      { numRuns: 25 },
    );
  });

  it("is free again once links expired, whose files go first", async () => {
    const person = await newPerson(platform);
    expect(await sendAs(person, 100, 100)).toBe("kept");
    expect(await sendAs(person, 1, 100)).toBe("studioFull");
    const { results } = await platform.env.DB.prepare(
      "select object_key as key from transfer_file",
    ).all<{ key: string }>();
    await platform.env.DB.exec("update transfer set expires_at = 0");
    await store.bucket.put(results[0]!.key, "old");
    expect(await sendAs(person, 100, 100)).toBe("kept");
    expect(await store.bucket.head(results[0]!.key)).toBeNull();
  });
});
