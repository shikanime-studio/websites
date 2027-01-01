// @vitest-environment node
import type { PersonId } from "../../testings/sorties";
import { Exit } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as schema from "../../schema";
import { emailOf, NOW, PEOPLE, planned, TOKEN } from "../../testings/sorties";
import { getShared, listSorties } from "./shown";

const statuses = fc.constantFrom(
  "requested" as const,
  "accepted" as const,
  "scheduled" as const,
  "completed" as const,
  "delivered" as const,
);
const who = fc.constantFrom<PersonId>(...PEOPLE);
const guests = [{ name: "Ana", email: "ana@example.com" }];
const few = { numRuns: 25 };

/** A photoshoot, from when Sorties had those: `client` asked `owner` for it. */
async function photoshoot(status: Parameters<typeof planned>[0]) {
  const made = await planned({
    kind: "shoot",
    requestedBy: "client",
    guests,
    ...status,
  });
  await made.db.insert(schema.sortieCast).values({
    sortieId: "1",
    userId: "stranger",
    role: "cosplayer",
    displayName: "stranger",
    createdAt: NOW,
  });
  await made.db.insert(schema.sortiePhotos).values({
    id: "p1",
    sortieId: "1",
    objectKey: "1/p1",
    contentType: "image/webp",
    sizeBytes: 3,
    uploadedBy: "owner",
    createdAt: NOW,
  });
  return made;
}

const valueOf = <A, E>(exit: Exit.Exit<A, E>): A => {
  if (Exit.isFailure(exit)) throw new Error("It failed");
  return exit.value;
};

describe("a sortie that was a photoshoot", () => {
  it("is a sortie of everyone who was on it", async () => {
    await fc.assert(
      fc.asyncProperty(statuses, who, async (status, id) => {
        const { run } = await photoshoot({ status });
        const isOver = status === "completed" || status === "delivered";
        expect(valueOf(await run(listSorties(id)))).toMatchObject([
          {
            id: "1",
            status: isOver ? "over" : "planning",
            // Addresses are for the two who ran it.
            guests: id === "owner" || id === "client" ? guests : [],
          },
        ]);
      }),
      few,
    );
  });

  it("still shows its photos and its people behind its link", async () => {
    const { run } = await photoshoot({ status: "delivered" });
    const shared = valueOf(await run(getShared(TOKEN)));
    expect(shared).toMatchObject({
      organiserName: "owner",
      photos: [{ id: "p1" }],
    });
    expect(shared?.attendees.toSorted()).toEqual([
      "client",
      "guest",
      "stranger",
    ]);
  });
});

describe("the link of a sortie", () => {
  it("tells nobody an address", async () => {
    const { run } = await planned({ guests });
    const text = JSON.stringify(valueOf(await run(getShared(TOKEN))));
    for (const email of [...PEOPLE.map(emailOf), "ana@example.com"]) {
      expect(text).not.toContain(email);
    }
  });

  it("opens nothing when it is another, or cut short", async () => {
    const { run } = await planned();
    await fc.assert(
      fc.asyncProperty(
        fc.oneof(
          fc.string(),
          fc.nat(23).map((end) => TOKEN.slice(0, end)),
        ),
        async (token) => {
          expect(valueOf(await run(getShared(token)))).toBeNull();
        },
      ),
      few,
    );
  });
});

describe("the sorties of someone", () => {
  it("are those they are on", async () => {
    const { run } = await planned();
    await fc.assert(
      fc.asyncProperty(who, async (id) => {
        const listed = valueOf(await run(listSorties(id)));
        expect(listed).toHaveLength(id === "owner" || id === "guest" ? 1 : 0);
      }),
      few,
    );
  });

  it("are all of them, however many they joined", async () => {
    const { db, run } = await planned();
    const ids = Array.from({ length: 150 }, (_, at) => `many-${String(at)}`);
    for (const id of ids) {
      await db.insert(schema.sorties).values({
        id,
        title: id,
        ledBy: "owner",
        requestedBy: "owner",
        timezone: "Europe/Paris",
        shareToken: id,
        guests: [],
        createdAt: NOW,
        updatedAt: NOW,
      });
      await db
        .insert(schema.sortieAttendees)
        .values({ sortieId: id, userId: "guest", createdAt: NOW });
    }
    const listed = valueOf(await run(listSorties("guest")));
    expect(listed.map(({ id }) => id).toSorted()).toEqual(
      ["1", ...ids].toSorted(),
    );
  });
});
