import type { Database } from "@shikanime-studio/platform";
import { users } from "../schema";

/** When everything in a test database was made. */
export const start = new Date(Date.UTC(2026, 0, 1));
export const dates = { createdAt: start, updatedAt: start };

export const addressOf = (person: string) => `${person}@example.com`;

/** Makes people known, whose names are their ids. */
export const addPeople = (
  db: Database.Db,
  people: readonly string[],
  isVerified: (person: string) => boolean = () => true,
) =>
  db.insert(users).values(
    people.map((id) => ({
      id,
      name: id,
      email: addressOf(id),
      emailVerified: isVerified(id),
      ...dates,
    })),
  );
