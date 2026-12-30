// @vitest-environment node
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as schema from "../../schema";
import { openDatabase } from "../database-fixture";
import { photoRoom } from "./photo-room";
import { givePhotoRoomBack, takePhotoRoom } from "./photo-store";

const PEOPLE = ["aiko", "ren", "mika", "sora", "yui", "kai"] as const;

/** One shoot, and people with an account. */
async function openShoot() {
  const db = openDatabase();
  const then = { createdAt: new Date(0), updatedAt: new Date(0) };
  await db.insert(schema.users).values(
    PEOPLE.map((id) => ({
      id,
      name: id,
      email: `${id}@example.com`,
      emailVerified: true,
      ...then,
    })),
  );
  await db.insert(schema.sorties).values({
    id: "1",
    title: "1",
    ledBy: "aiko",
    requestedBy: "ren",
    shareToken: "1",
    ...then,
  });
  return db;
}

// Far larger than a photo may be, so that few of them fill a room.
const sent = fc.array(
  fc.record({
    uploadedBy: fc.constantFrom(...PEOPLE),
    size: fc.oneof(
      fc.integer({ min: 1, max: photoRoom.person }),
      fc.constantFrom(1, photoRoom.person / 2, photoRoom.person),
    ),
    isStored: fc.boolean(),
  }),
  { minLength: 1, maxLength: 25 },
);

const photo = (id: number, uploadedBy: string, size: number) => ({
  id: String(id),
  sortieId: "1",
  objectKey: `sorties/1/${String(id)}.jpeg`,
  contentType: "image/jpeg",
  sizeBytes: size,
  uploadedBy,
  createdAt: new Date(1000),
});

describe("takePhotoRoom", () => {
  it("keeps a photo exactly when both rooms have a place for it", async () => {
    await fc.assert(
      fc.asyncProperty(sent, async (photos) => {
        const db = await openShoot();
        const rooms = new Map<string, number>();
        let everyone = 0;
        for (const [at, { uploadedBy, size, isStored }] of photos.entries()) {
          const own = rooms.get(uploadedBy) ?? 0;
          const full =
            own + size > photoRoom.person
              ? "person"
              : everyone + size > photoRoom.everyone
                ? "everyone"
                : null;
          const row = photo(at, uploadedBy, size);
          expect(await takePhotoRoom(db, row)).toBe(full);
          if (full !== null) continue;
          if (isStored) {
            rooms.set(uploadedBy, own + size);
            everyone += size;
          } else {
            await givePhotoRoomBack(db, row.id);
          }
        }
        const kept = await db.select().from(schema.sortiePhotos);
        expect(kept.reduce((sum, { sizeBytes }) => sum + sizeBytes, 0)).toBe(
          everyone,
        );
      }),
      { numRuns: 60 },
    );
  });

  it("writes the photo as it was given", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(...PEOPLE),
        fc.integer({ min: 1, max: photoRoom.person }),
        async (uploadedBy, size) => {
          const db = await openShoot();
          const row = photo(1, uploadedBy, size);
          await takePhotoRoom(db, row);
          expect(await db.select().from(schema.sortiePhotos)).toEqual([row]);
        },
      ),
      { numRuns: 30 },
    );
  });
});
