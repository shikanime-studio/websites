import type { StorePolicy } from "../lib/policy";
import type { Storages } from "../lib/storages";
import type { OpenBox, Store } from "../lib/store";
import type { Schema } from "../schema";
import type { Platform } from "./platform";
import { Settings } from "@shikanime-studio/std";
import { drizzle } from "drizzle-orm/d1";
import { Effect } from "effect";
import { openBox } from "../lib/boxes";
import { pagePolicy, workerPolicy } from "../lib/policy";
import { r2Storage } from "../lib/r2-storage";

/** Where Boites keeps everything, and who has a box in it. */

export const Quota = 32 * 1024 * 1024;

/** What a Worker follows that is told nothing. */
export const usualPolicy: StorePolicy = {
  ...Effect.runSync(Settings.decided({})(workerPolicy)),
  ...Effect.runSync(Settings.decided({})(pagePolicy)),
};

interface Room {
  /** What is not as usual. */
  readonly policy?: Partial<StorePolicy>;
  /** For each person. */
  readonly quota?: number;
  /** For each person, with credit. */
  readonly creditRoom?: number;
  readonly mostOfAll?: number;
  /** What they brought. */
  readonly ownOf?: Storages["ownOf"];
  readonly google?: Storages["google"];
}

export const storeOf = (
  { env }: Platform,
  {
    quota = Quota,
    creditRoom = 0,
    mostOfAll = Number.MAX_SAFE_INTEGER,
    google = "offered",
    ownOf = () => Effect.succeed(null),
    policy,
  }: Room = {},
): Store => ({
  db: drizzle<Schema>(env.DB),
  storages: { studio: r2Storage(env.BUCKET), google, ownOf },
  quotaOf: () => Effect.succeed(quota),
  creditRoomOf: () => Effect.succeed(creditRoom),
  mostOfAll: Effect.succeed(mostOfAll),
  policy: { ...usualPolicy, ...policy },
});

let people = 0;

/** Someone new, with room or without. */
export async function newPerson(
  { env: { DB } }: Platform,
  room: OpenBox["room"] = "some",
): Promise<string> {
  const id = `person-${String(people++)}`;
  await DB.prepare("insert into person (id, storage_since) values (?, ?)")
    .bind(id, room === "some" ? 1 : null)
    .run();
  return id;
}

/** The drive of someone new, for the code below the server. */
export async function newBox(platform: Platform, room?: Room) {
  const store = storeOf(platform, room);
  const person = await newPerson(platform);
  const caller = { app: "fade", person };
  const box = await Effect.runPromise(openBox(store, caller, "drive"));
  return { store, box, person };
}
