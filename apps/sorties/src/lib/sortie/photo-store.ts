import type { Db } from "../database";
import type { FullRoom } from "./photo-room";
import { eq, sql } from "drizzle-orm";
import * as schema from "../../schema";
import { photoRoom } from "./photo-room";

type NewPhoto = typeof schema.sortiePhotos.$inferInsert & { id: string };

const { sortiePhotos: photos } = schema;
const kept = sql<number>`coalesce(sum(${photos.size}), 0)`;

/**
 * Takes the room of a photo before it is stored, or says whose room is full.
 * It looks and writes in one statement, so that photos sent at the same moment
 * can't share the last of it.
 */
export async function takePhotoRoom(
  db: Db,
  photo: NewPhoto,
): Promise<FullRoom | null> {
  const createdAt = Math.floor(photo.createdAt.getTime() / 1000);
  const ofPerson = sql`(select ${kept} from ${photos} where ${photos.uploadedBy} = ${photo.uploadedBy})`;
  const ofEveryone = sql`(select ${kept} from ${photos})`;
  const taken = await db
    .insert(photos)
    .select(
      sql`select ${photo.id}, ${photo.sortieId}, ${photo.objectKey}, ${photo.contentType}, ${photo.size}, ${photo.uploadedBy}, ${createdAt} where ${ofPerson} + ${photo.size} <= ${photoRoom.person} and ${ofEveryone} + ${photo.size} <= ${photoRoom.everyone}`,
    )
    .returning({ id: photos.id });
  if (taken.length > 0) return null;
  const [used] = await db
    .select({ bytes: kept })
    .from(photos)
    .where(eq(photos.uploadedBy, photo.uploadedBy));
  return (used?.bytes ?? 0) + photo.size > photoRoom.person
    ? "person"
    : "everyone";
}

/** Gives the room back, for a photo that could not be stored. */
export async function givePhotoRoomBack(db: Db, id: string): Promise<void> {
  await db.delete(photos).where(eq(photos.id, id));
}
