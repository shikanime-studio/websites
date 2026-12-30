// @vitest-environment node
import type { Device } from "@shikanime-studio/accounts-sdk/devices";
import { Buffer } from "node:buffer";
import { createECDH } from "node:crypto";
import { eq } from "drizzle-orm";
import { Effect, Redacted } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { pushDevices, sessions, users } from "../../schema";
import { openDatabase } from "../database-fixture";
import { forgetDevice, isKept, keepDevice, showOnDevices } from "./devices";
import { pushSender } from "./vapid";

const people = ["ann", "ben"] as const;
/** Each is signed in twice. */
const signIns = people.flatMap((userId) =>
  ["phone", "computer"].map((name) => ({
    userId,
    sessionId: `${userId}-${name}`,
  })),
);
const site = "https://accounts.example";
const start = new Date(Date.UTC(2026, 0, 1));
const dates = { createdAt: start, updatedAt: start };
const sender = pushSender(Redacted.make("a secret"), site);

const browser = createECDH("prime256v1");
browser.generateKeys();
const deviceAt = (at: number): Device => ({
  endpoint: `https://fcm.googleapis.com/${String(at)}`,
  publicKey: browser.getPublicKey("base64url"),
  auth: Buffer.alloc(16).toString("base64url"),
  language: "en",
});

async function accounts() {
  const db = openDatabase();
  await db.insert(users).values(
    people.map((id) => ({
      id,
      name: id,
      email: `${id}@example.com`,
      emailVerified: true,
      ...dates,
    })),
  );
  await db.insert(sessions).values(
    signIns.map(({ userId, sessionId }) => ({
      id: sessionId,
      token: sessionId,
      userId,
      expiresAt: start,
      ...dates,
    })),
  );
  return db;
}

const signIn = fc.constantFrom(...signIns);
const place = fc.nat({ max: 3 });
const step = fc.oneof(
  fc.record({ do: fc.constant("keep" as const), signIn, place }),
  fc.record({ do: fc.constant("forget" as const), signIn, place }),
  fc.record({ do: fc.constant("sign out" as const), signIn }),
  fc.record({
    do: fc.constant("leave the browser" as const),
    place,
    status: fc.constantFrom(403, 404, 410),
  }),
);

describe("the devices that show news", () => {
  it("are those where their owner turned it on, while they are signed in", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(step, { maxLength: 12 }),
        fc.uniqueArray(fc.constantFrom(...people)),
        async (steps, told) => {
          const db = await accounts();
          const kept = new Map<string, (typeof signIns)[number]>();
          const signedOut = new Set<string>();
          const gone = new Map<string, number>();
          for (const each of steps) {
            if (each.do === "leave the browser") {
              gone.set(deviceAt(each.place).endpoint, each.status);
              continue;
            }
            const { userId, sessionId } = each.signIn;
            if (signedOut.has(sessionId)) continue;
            if (each.do === "sign out") {
              signedOut.add(sessionId);
              await db.delete(sessions).where(eq(sessions.id, sessionId));
              for (const [endpoint, owner] of kept) {
                if (owner.sessionId === sessionId) kept.delete(endpoint);
              }
              continue;
            }
            const device = deviceAt(each.place);
            if (each.do === "keep") {
              await keepDevice(db, each.signIn, device, start);
              kept.set(device.endpoint, each.signIn);
            } else {
              await forgetDevice(db, each.signIn, device.endpoint);
              if (kept.get(device.endpoint)?.userId === userId) {
                kept.delete(device.endpoint);
              }
            }
          }
          for (const [at, owner] of [0, 1, 2, 3].flatMap((at) =>
            signIns.map((owner) => [at, owner] as const),
          )) {
            const { endpoint } = deviceAt(at);
            expect(await isKept(db, owner, endpoint)).toBe(
              kept.get(endpoint)?.sessionId === owner.sessionId,
            );
          }

          const said = { title: "t", body: "b" };
          const asked: string[] = [];
          await Effect.runPromise(
            showOnDevices(
              db,
              told.map((userId) => ({
                id: `news-of-${userId}`,
                userId,
                words: { en: said, fr: said, ja: said },
              })),
              {
                sender,
                site,
                now: start.getTime(),
                send: (address) => {
                  const endpoint = String(address);
                  asked.push(endpoint);
                  return Promise.resolve(
                    new Response(null, {
                      status: gone.get(endpoint) ?? 201,
                    }),
                  );
                },
              },
            ),
          );
          const meant = [...kept].flatMap(([endpoint, { userId }]) =>
            told.includes(userId) ? [endpoint] : [],
          );
          expect(asked.sort()).toEqual(meant.sort());
          // A browser that is no longer there is not asked again.
          const left = await db
            .select({ endpoint: pushDevices.endpointUrl })
            .from(pushDevices);
          expect(left.map(({ endpoint }) => endpoint).sort()).toEqual(
            [...kept.keys()]
              .filter((one) => !meant.includes(one) || !gone.has(one))
              .sort(),
          );
        },
      ),
      { numRuns: 60 },
    );
  });

  it("never stop the app that tells, whatever a push service does", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.oneof(
          fc
            .integer({ min: 200, max: 599 })
            .map(
              (status) => () => Promise.resolve(new Response(null, { status })),
            ),
          fc.string().map((why) => () => Promise.reject(new Error(why))),
        ),
        async (send) => {
          const db = await accounts();
          const [owner = { userId: "", sessionId: "" }] = signIns;
          await keepDevice(db, owner, deviceAt(0), start);
          const said = { title: "t", body: "b" };
          const words = { en: said, fr: said, ja: said };
          await Effect.runPromise(
            showOnDevices(db, [{ id: "n", userId: owner.userId, words }], {
              sender,
              site,
              now: start.getTime(),
              send,
            }),
          );
        },
      ),
      { numRuns: 30 },
    );
  });
});
