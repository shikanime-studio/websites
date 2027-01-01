// @vitest-environment node
import type { Device } from "@shikanime-studio/accounts-sdk/devices";
import { Buffer } from "node:buffer";
import { createECDH } from "node:crypto";
import { eq } from "drizzle-orm";
import { Duration, Effect, Redacted } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { pushDevices, sessions } from "../../schema";
import { openDatabase } from "../../testings/database";
import { addPeople, dates, start } from "../../testings/people";
import {
  forgetDevice,
  forgetDevicesOf,
  isKept,
  keepDevice,
  showOnDevices,
  showsNews,
} from "./devices";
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
const sender = pushSender(Redacted.make("a secret"), {
  site,
  headerHoldsFor: Duration.hours(1),
});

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
  await addPeople(db, people);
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
  fc.record({ do: fc.constant("turn off elsewhere" as const), signIn }),
  fc.record({ do: fc.constant("sign out" as const), signIn }),
  fc.record({
    do: fc.constant("leave the browser" as const),
    place,
    status: fc.constantFrom(403, 404, 410),
  }),
);

type Step = typeof step extends fc.Arbitrary<infer T> ? T : never;
type Accounts = Awaited<ReturnType<typeof accounts>>;

/** What should be so after some steps: whose each browser is, and who left. */
interface Model {
  readonly kept: Map<string, (typeof signIns)[number]>;
  readonly signedOut: Set<string>;
  readonly gone: Map<string, number>;
}
const newModel = (): Model => ({
  kept: new Map(),
  signedOut: new Set(),
  gone: new Map(),
});

function dropSignIn({ kept }: Model, id: string) {
  for (const [endpoint, { sessionId }] of kept) {
    if (sessionId === id) kept.delete(endpoint);
  }
}

async function signOut(db: Accounts, model: Model, id: string) {
  model.signedOut.add(id);
  await db.delete(sessions).where(eq(sessions.id, id));
  dropSignIn(model, id);
}

/** Does it, and says in the model what should come of it. */
async function take(db: Accounts, model: Model, each: Step) {
  if (each.do === "leave the browser") {
    model.gone.set(deviceAt(each.place).endpoint, each.status);
    return;
  }
  const { userId, sessionId } = each.signIn;
  if (model.signedOut.has(sessionId)) return;
  if (each.do === "sign out") return signOut(db, model, sessionId);
  if (each.do === "turn off elsewhere") {
    await forgetDevicesOf(db, each.signIn);
    dropSignIn(model, sessionId);
    return;
  }
  const device = deviceAt(each.place);
  const { endpoint } = device;
  if (each.do === "keep") {
    await keepDevice(db, each.signIn, device, start);
    model.kept.set(endpoint, each.signIn);
    return;
  }
  await forgetDevice(db, each.signIn, endpoint);
  if (model.kept.get(endpoint)?.userId === userId) model.kept.delete(endpoint);
}

async function expectKept(db: Accounts, { kept }: Model) {
  const showing = new Set(
    Array.from(kept.values(), ({ sessionId }) => sessionId),
  );
  for (const owner of signIns) {
    expect(await showsNews(db, owner)).toBe(showing.has(owner.sessionId));
  }
  for (const at of [0, 1, 2, 3]) {
    const { endpoint } = deviceAt(at);
    for (const owner of signIns) {
      expect(await isKept(db, owner, endpoint)).toBe(
        kept.get(endpoint)?.sessionId === owner.sessionId,
      );
    }
  }
}

const said = { title: "t", body: "b" };
const newsFor = (userId: string) => ({
  id: `news-of-${userId}`,
  userId,
  words: { en: said, fr: said, ja: said },
});

/** Tells people something, through a push service that answers with `send`. */
const show = (db: Accounts, told: readonly string[], send: typeof fetch) =>
  Effect.runPromise(
    showOnDevices(db, told.map(newsFor), {
      sender,
      site,
      now: start.getTime(),
      send,
      waitsFor: Duration.hours(1),
      patience: Duration.seconds(10),
      devicesTogether: 2,
    }),
  );

/** Tells people something, and gives the browsers that were asked. */
async function askedFor(
  db: Accounts,
  { gone }: Model,
  told: readonly string[],
) {
  const asked: string[] = [];
  await show(db, told, (address) => {
    const endpoint = String(address);
    asked.push(endpoint);
    const status = gone.get(endpoint) ?? 201;
    return Promise.resolve(new Response(null, { status }));
  });
  return asked.sort();
}

const endpointsIn = async (db: Accounts) => {
  const left = await db
    .select({ endpoint: pushDevices.endpointUrl })
    .from(pushDevices);
  return left.map(({ endpoint }) => endpoint).sort();
};

describe("the devices that show news", () => {
  it("are those where their owner turned it on, while they are signed in", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(step, { maxLength: 12 }),
        fc.uniqueArray(fc.constantFrom(...people)),
        async (steps, told) => {
          const db = await accounts();
          const model = newModel();
          for (const each of steps) await take(db, model, each);
          await expectKept(db, model);

          const { kept, gone } = model;
          const meant = [...kept].flatMap(([endpoint, { userId }]) =>
            told.includes(userId) ? [endpoint] : [],
          );
          expect(await askedFor(db, model, told)).toEqual(meant.sort());
          // A browser that is no longer there is not asked again.
          expect(await endpointsIn(db)).toEqual(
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
          await show(db, [owner.userId], send);
        },
      ),
      { numRuns: 30 },
    );
  });
});
