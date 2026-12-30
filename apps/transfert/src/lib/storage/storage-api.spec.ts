import type { Schema } from "../../schema";
import type { Platform } from "../drive/drive-fixture";
import type { Storage } from "./storage-api";
import { NotConnected } from "@shikanime-studio/vfs/drive";
import { drizzle } from "drizzle-orm/d1";
import { Effect } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  emailOf,
  makeGoogles,
  newPerson,
  plenty,
  startPlatform,
} from "../drive/drive-fixture";
import { ownersIn } from "../drive/drive-owner";
import { driveHttp } from "../drive/drive-server";
import { askStorage, forgetGoogle } from "./storage-api";

vi.setConfig({ testTimeout: 30_000 });

const Site = "https://transfert.test";
let platform: Platform;
beforeAll(async () => {
  platform = await startPlatform();
}, 60_000);
afterAll(() => platform.dispose());
const googles = makeGoogles(() => platform);

interface Asking {
  readonly owners?: string;
  readonly isOffered?: boolean;
  readonly origin?: string;
}

const as =
  (
    person: string | null,
    { owners, isOffered = true, origin = Site }: Asking = {},
  ) =>
  <A, E>(effect: Effect.Effect<A, E>) => {
    const fetchHere: typeof fetch = (input, init) => {
      const request = new Request(input, init);
      request.headers.set("origin", origin);
      return driveHttp(request, {
        ...plenty,
        db: drizzle<Schema>(platform.env.DB),
        bucket: platform.env.BUCKET,
        whoIs: () =>
          Promise.resolve(
            person === null
              ? null
              : { id: person, email: emailOf(person), emailVerified: true },
          ),
        owners: ownersIn(owners ?? ""),
        google: isOffered ? googles.google : undefined,
        origins: [Site],
        projectOrigins: ["https://guest.test"],
        projectsOf: () => Effect.fail(new NotConnected()),
      });
    };
    return Effect.runPromise(
      Effect.provideService(effect, FetchHttpClient.Fetch, fetchHere),
    );
  };

describe("where someone keeps their files", () => {
  it("is what they chose, as far as they can", async () => {
    const link = fc.constantFrom("none", "connected", "lost" as const);
    await fc.assert(
      fc.asyncProperty(
        link,
        fc.boolean(),
        fc.boolean(),
        async (link, isOwner, isOffered) => {
          const person = await newPerson(platform);
          if (link !== "none") await googles.connect(person);
          if (link === "lost") googles.revoked.add(person);
          const options = {
            isOffered,
            ...(isOwner && { owners: emailOf(person) }),
          };
          const expected = {
            studio: isOwner ? "room" : "none",
            google: isOffered ? link : "unavailable",
          };
          const found: Storage = await as(person, options)(askStorage(Site));
          expect(found).toEqual(expected);
        },
      ),
      { numRuns: 12 },
    );
  });

  it("is forgotten for who asks, and for nobody else", async () => {
    const [mine, theirs] = [
      await newPerson(platform),
      await newPerson(platform),
    ];
    await googles.connect(mine);
    await googles.connect(theirs);
    await as(mine)(forgetGoogle(Site));
    expect((await as(mine)(askStorage(Site))).google).toBe("none");
    expect((await as(theirs)(askStorage(Site))).google).toBe("connected");
  });

  it("is told to nobody without a session, nor to other sites", async () => {
    const person = await newPerson(platform);
    await googles.connect(person);
    for (const asked of [
      as(null),
      as(person, { origin: "https://guest.test" }),
      as(person, { origin: "https://other.test" }),
    ]) {
      await expect(asked(askStorage(Site))).rejects.toThrow();
      await expect(asked(forgetGoogle(Site))).rejects.toThrow();
    }
    expect((await as(person)(askStorage(Site))).google).toBe("connected");
  });
});
