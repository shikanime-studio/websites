import type { Device } from "@shikanime-studio/accounts-sdk/devices";
import type { Arrived, Db } from "../news";
import type { PushSender } from "./vapid";
import { and, eq, inArray } from "drizzle-orm";
import { Array, Effect } from "effect";
import { pushDevices } from "../../schema";
import { sealed } from "./sealed";

/** Whose browser it is, and since which sign-in. */
export interface SignIn {
  readonly userId: string;
  readonly sessionId: string;
}

/** Whether this browser shows news for whoever is signed in there. */
export async function isKept(
  db: Db,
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
  db: Db,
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
  db: Db,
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

/**
 * The browser was removed, the person took their permission back, or the address
 * was made for a key that Accounts had before.
 */
const isGone = (status: number) =>
  status === 403 || status === 404 || status === 410;

/** How long a push service keeps a message for a device that is off. */
const waitsFor = 24 * 60 * 60;

/**
 * Shows people what they were told, on each device where they turned that on.
 * It never fails: the news is in the bell anyway.
 */
export const showOnDevices = Effect.fnUntraced(
  function* (
    db: Db,
    arrived: readonly Arrived[],
    {
      sender,
      site,
      now,
      send = (input, init) => fetch(input, init),
    }: {
      sender: PushSender;
      site: string;
      now: number;
      send?: typeof fetch;
    },
  ) {
    const news = new Map(arrived.map((one) => [one.userId, one]));
    if (news.size === 0) return;
    const devices = yield* Effect.forEach(
      // D1 takes 100 values in a statement.
      Array.chunksOf([...news.keys()], 90),
      (people) =>
        Effect.tryPromise(() =>
          db
            .select()
            .from(pushDevices)
            .where(inArray(pushDevices.userId, people)),
        ),
    );
    yield* Effect.forEach(
      devices.flat(),
      ({ id, userId, endpointUrl, publicKey, authSecret, language }) =>
        Effect.gen(function* () {
          const one = news.get(userId);
          if (!one) return;
          const answer = yield* Effect.tryPromise(async (signal) =>
            send(endpointUrl, {
              method: "POST",
              signal,
              redirect: "manual",
              headers: {
                authorization: await sender.authorize(endpointUrl, now),
                "content-encoding": "aes128gcm",
                "content-type": "application/octet-stream",
                ttl: String(waitsFor),
              },
              body: await sealed(
                JSON.stringify({
                  ...one.words[language],
                  tag: one.id,
                  url: `${site}/news/${one.id}`,
                }),
                { publicKey, auth: authSecret },
              ),
            }),
          ).pipe(Effect.timeout("10 seconds"));
          if (isGone(answer.status)) {
            yield* Effect.tryPromise(() =>
              db.delete(pushDevices).where(eq(pushDevices.id, id)),
            );
          } else if (!answer.ok) {
            yield* Effect.logWarning("A push was refused", answer.status);
          }
        }).pipe(
          Effect.catchCause((cause) =>
            Effect.logWarning("A device was not told", cause),
          ),
        ),
      { concurrency: 5, discard: true },
    );
  },
  Effect.catchCause((cause) => Effect.logWarning("No device was told", cause)),
);
