// @vitest-environment node
import type { Invitation } from "@shikanime-studio/sorties-sdk/invitation";
import {
  Invitations,
  layer as invitationsAt,
} from "@shikanime-studio/sorties-sdk/invitation";
import { Effect, Layer } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import * as schema from "../../schema";
import { openDatabase } from "../../testings/database";
import { answerInvitations } from "./invitations-server";
import { statusAt } from "./moment";

const now = new Date(0);
const token = fc.stringMatching(/^[a-f0-9]{24}$/);
const sortie = fc.record({
  title: fc.string({ minLength: 1 }),
  shareToken: token,
  startsLocal: fc.option(fc.constantFrom("2027-01-02", "2027-07-08T10:30")),
  timezone: fc.constantFrom("Europe/Paris", "Asia/Tokyo"),
  durationMinutes: fc.integer({ min: 30, max: 900 }),
  locationName: fc.string({ minLength: 1 }),
});
type Sortie = typeof sortie extends fc.Arbitrary<infer T> ? T : never;

async function databaseWith(sorties: readonly Sortie[]) {
  const db = openDatabase();
  const dates = { createdAt: now, updatedAt: now };
  await db.insert(schema.users).values({
    ...{ id: "ana", name: "Ana", email: "ana@example.com" },
    ...{ emailVerified: true, ...dates },
  });
  for (const each of sorties) {
    await db.insert(schema.sorties).values({
      ...each,
      ...{ id: each.shareToken, ledBy: "ana", requestedBy: "ana", ...dates },
    });
  }
  return db;
}

/** What stands in for Sorties now. Effect keeps the first `fetch` it finds. */
let answer: (request: Request) => Promise<Response>;
beforeAll(() => {
  vi.stubGlobal("fetch", (input: RequestInfo, init?: RequestInit) =>
    answer(new Request(input, init)),
  );
});
afterAll(() => vi.unstubAllGlobals());

/** Asks as another app does, with the tested server in place of Sorties. */
async function ask(
  sorties: readonly Sortie[],
  tokens: readonly string[],
): Promise<readonly Invitation[]> {
  const db = await databaseWith(sorties);
  answer = (request) =>
    answerInvitations(request, { db, telemetry: Layer.empty });
  return Invitations.pipe(
    Effect.flatMap(({ read }) => read(tokens)),
    Effect.provide(invitationsAt({ site: "https://sorties.test" })),
    Effect.runPromise,
  );
}

it("tells what each link opens, and nothing of the others", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.uniqueArray(sortie, {
        maxLength: 6,
        selector: ({ shareToken }) => shareToken,
      }),
      fc.uniqueArray(token, { maxLength: 3 }),
      fc.nat({ max: 6 }),
      async (all, unknown, count) => {
        const asked = all.slice(0, count);
        const told = await ask(all, [
          ...asked.map(({ shareToken }) => shareToken),
          ...unknown.filter((one) => !all.some((s) => s.shareToken === one)),
        ]);
        const byToken = new Map(told.map((each) => [each.token, each]));
        expect([...byToken.keys()].sort()).toEqual(
          asked.map(({ shareToken }) => shareToken).sort(),
        );
        for (const { shareToken, title, startsLocal } of asked) {
          expect(byToken.get(shareToken)).toMatchObject({ title, startsLocal });
        }
        // Where it is, and who comes, is for who opens it.
        for (const each of told) {
          expect(Object.keys(each).sort()).toEqual(
            ["overAt", "startsLocal", "timezone", "title", "token"].sort(),
          );
        }
      },
    ),
    { numRuns: 30 },
  );
});

it("tells when a sortie is over, as its own page does", async () => {
  await fc.assert(
    fc.asyncProperty(
      sortie,
      fc.integer({ min: -3 * 86_400_000, max: 3 * 86_400_000 }),
      async (one, off) => {
        const [told] = await ask([one], [one.shareToken]);
        const overAt = told?.overAt ?? null;
        expect(overAt === null).toBe(one.startsLocal === null);
        if (overAt === null) return;
        const status = statusAt({ ...one, status: "scheduled" }, overAt + off);
        expect(status === "over").toBe(off >= 0);
      },
    ),
    { numRuns: 30 },
  );
});
