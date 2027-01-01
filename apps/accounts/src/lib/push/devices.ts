import type { Device } from "@shikanime-studio/accounts-sdk/devices";
import type { Language } from "@shikanime-studio/design/i18n/languages";
import type { Arrived } from "../news";
import type { PushPolicy } from "../policy";
import type { PushSender } from "./vapid";
import { Database } from "@shikanime-studio/platform";
import { and, eq, inArray } from "drizzle-orm";
import { Array, Duration, Effect } from "effect";
import { pushDevices } from "../../schema";
import { sealed } from "./sealed";

/** Whose browser it is, and since which sign-in. */
export interface SignIn {
  readonly userId: string;
  readonly sessionId: string;
}

/** Whether this browser shows news for whoever is signed in there. */
export async function isKept(
  db: Database.Db,
  { sessionId }: SignIn,
  endpoint: string,
): Promise<boolean> {
  const rows = await db
    .select({ id: pushDevices.id })
    .from(pushDevices)
    .where(
      and(
        eq(pushDevices.endpointUrl, endpoint),
        eq(pushDevices.sessionId, sessionId),
      ),
    );
  return rows.length > 0;
}

/** From now on this browser shows news, and only for who is signed in now. */
export async function keepDevice(
  db: Database.Db,
  owner: SignIn,
  { endpoint, auth, ...device }: Device,
  now: Date,
): Promise<void> {
  const kept = {
    ...owner,
    ...device,
    endpointUrl: endpoint,
    authSecret: auth,
    createdAt: now,
  };
  await db
    .insert(pushDevices)
    .values({ id: crypto.randomUUID(), ...kept })
    .onConflictDoUpdate({
      target: pushDevices.endpointUrl,
      set: kept,
    });
}

export async function forgetDevice(
  db: Database.Db,
  { userId }: SignIn,
  endpoint: string,
): Promise<void> {
  await db
    .delete(pushDevices)
    .where(
      and(
        eq(pushDevices.endpointUrl, endpoint),
        eq(pushDevices.userId, userId),
      ),
    );
}

const ofSignIn = ({ userId, sessionId }: SignIn) =>
  and(eq(pushDevices.sessionId, sessionId), eq(pushDevices.userId, userId));

/** Whether the browser of a sign-in shows news, as it has one of its own. */
export async function showsNews(
  db: Database.Db,
  owner: SignIn,
): Promise<boolean> {
  const rows = await db
    .select({ id: pushDevices.id })
    .from(pushDevices)
    .where(ofSignIn(owner))
    .limit(1);
  return rows.length > 0;
}

/** The browser learns it from the next page of Accounts that it opens. */
export async function forgetDevicesOf(
  db: Database.Db,
  owner: SignIn,
): Promise<void> {
  await db.delete(pushDevices).where(ofSignIn(owner));
}

/**
 * The browser was removed, the person took their permission back, or the address
 * was made for a key that Accounts had before.
 */
const isGone = (status: number) =>
  status === 403 || status === 404 || status === 410;

type PushDevice = typeof pushDevices.$inferSelect;

export interface Showing extends Pick<
  PushPolicy,
  "devicesTogether" | "patience" | "waitsFor"
> {
  readonly sender: PushSender;
  readonly site: string;
  readonly now: number;
  readonly send?: typeof fetch;
}

const devicesOf = (db: Database.Db, people: readonly string[]) =>
  Effect.forEach(Database.partsOf(people), (some) =>
    Effect.tryPromise(() =>
      db.select().from(pushDevices).where(inArray(pushDevices.userId, some)),
    ),
  ).pipe(Effect.map(Array.flatten));

/** What the device shows, and where a press on it leads. */
const noticeOf = ({ id, words }: Arrived, language: Language, site: string) =>
  JSON.stringify({
    ...words[language],
    tag: id,
    url: `${site}/news/${id}`,
  });

/** One message, as only that device can read it. */
const pushTo = (
  { endpointUrl, publicKey, authSecret, language }: PushDevice,
  one: Arrived,
  {
    sender,
    site,
    now,
    patience,
    waitsFor,
    send = (input, init) => fetch(input, init),
  }: Showing,
) =>
  Effect.tryPromise(async (signal) =>
    send(endpointUrl, {
      method: "POST",
      signal,
      redirect: "manual",
      headers: {
        authorization: await sender.authorize(endpointUrl, now),
        "content-encoding": "aes128gcm",
        "content-type": "application/octet-stream",
        ttl: String(Duration.toSeconds(waitsFor)),
      },
      body: await sealed(noticeOf(one, language, site), {
        publicKey,
        auth: authSecret,
      }),
    }),
  ).pipe(Effect.timeout(patience));

/** Tells one device, and forgets it when nobody is there any more. */
const showOn = Effect.fnUntraced(
  function* (
    db: Database.Db,
    device: PushDevice,
    one: Arrived,
    showing: Showing,
  ) {
    const { ok, status } = yield* pushTo(device, one, showing);
    if (isGone(status)) {
      yield* Effect.tryPromise(() =>
        db.delete(pushDevices).where(eq(pushDevices.id, device.id)),
      );
    } else if (!ok) {
      yield* Effect.logWarning("A push was refused", status);
    }
  },
  Effect.catchCause((cause) =>
    Effect.logWarning("A device was not told", cause),
  ),
);

/**
 * Shows people what they were told, on each device where they turned that on.
 * It never fails: the news is in the bell anyway.
 */
export const showOnDevices = Effect.fnUntraced(
  function* (db: Database.Db, arrived: readonly Arrived[], showing: Showing) {
    const news = new Map(arrived.map((one) => [one.userId, one]));
    yield* Effect.forEach(
      yield* devicesOf(db, [...news.keys()]),
      (device) => {
        const one = news.get(device.userId);
        return one ? showOn(db, device, one, showing) : Effect.void;
      },
      { concurrency: showing.devicesTogether, discard: true },
    );
  },
  Effect.catchCause((cause) => Effect.logWarning("No device was told", cause)),
);
