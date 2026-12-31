import type { Schema } from "../schema";
import type { Platform } from "./drive/drive-fixture";
import type { DriveFiles } from "./drive/drive-store";
import { randomTransferId } from "@shikanime-studio/transfert-sdk/transfer";
import { drizzle } from "drizzle-orm/d1";
import { Effect } from "effect";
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
import { newPerson, startPlatform } from "./drive/drive-fixture";
import { makeDriveStore } from "./drive/drive-store";
import { studioHasRoom } from "./studio-room";
import { takeTransfer } from "./transfer-store";

// On a database and a bucket that are Cloudflare's own, run here.
vi.setConfig({ testTimeout: 60_000 });

let platform: Platform;
let store: DriveFiles;

beforeAll(async () => {
  platform = await startPlatform();
  store = {
    db: drizzle<Schema>(platform.env.DB),
    bucket: platform.env.BUCKET,
  };
}, 60_000);
afterAll(() => platform.dispose());

const tables = ["transfer", "drive_upload", "drive_entry"];
const clear = () =>
  platform.env.DB.batch(
    tables.map((table) => platform.env.DB.prepare(`delete from ${table}`)),
  );
beforeEach(clear);

const run = Effect.runPromise;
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

const keepAs = (person: string, size: number, mostOfAll: number) =>
  run(
    makeDriveStore(store, {
      id: person,
      quota: Effect.succeed(most),
      mostOfAll: Effect.succeed(mostOfAll),
    })
      .begin({
        ...{ kind: "create", folder: "root", size },
        name: crypto.randomUUID(),
      })
      .pipe(
        Effect.as("kept"),
        Effect.catchTag("StudioFull", () => Effect.succeed("studioFull")),
      ),
  );

const things = fc.array(
  fc.record({
    who: fc.nat(2),
    isLink: fc.boolean(),
    size: fc.integer({ min: 1, max: 100 }),
  }),
  { minLength: 1, maxLength: 8 },
);

describe("the room of the whole studio", () => {
  it("is one for links and drives, whoever they are of", async () => {
    const people = [
      await newPerson(platform),
      await newPerson(platform),
      await newPerson(platform),
    ];
    await fc.assert(
      fc.asyncProperty(things, fc.nat(300), async (things, mostOfAll) => {
        await clear();
        let held = 0;
        for (const { who, isLink, size } of things) {
          const add = isLink ? sendAs : keepAs;
          const fits = held + size <= mostOfAll;
          expect(await add(people[who]!, size, mostOfAll)).toBe(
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
    expect(await keepAs(person, 1, 100)).toBe("studioFull");
    const { results } = await platform.env.DB.prepare(
      "select object_key as key from transfer_file",
    ).all<{ key: string }>();
    await platform.env.DB.exec("update transfer set expires_at = 0");
    await store.bucket.put(results[0]!.key, "old");
    expect(await keepAs(person, 100, 100)).toBe("kept");
    expect(await store.bucket.head(results[0]!.key)).toBeNull();
  });

  it("does not count what Google Drive keeps", async () => {
    const person = await newPerson(platform);
    await platform.env.DB.prepare(
      `insert into drive_entry
        (id, user_id, folder, name, kind, size, revision, google_id,
          modified_at)
       values ('a', ?, 'root', 'a', 'file', 1000, 'r', 'g', 0)`,
    )
      .bind(person)
      .run();
    expect(await studioHasRoom(store, 1, 1)).toBe(true);
  });
});
