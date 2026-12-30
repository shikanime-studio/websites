import type { StorageKind } from "@shikanime-studio/boites-sdk/boxes";
import type { Storage } from "./storage";
import type { Store } from "./store";
import { Unavailable } from "@shikanime-studio/vfs";
import { eq } from "drizzle-orm";
import { Effect } from "effect";
import { people } from "../schema";
import { attempt } from "./attempt";

/**
 * The storages that contents can be in. Each person has one for their new
 * files, ours or one they brought, and what is in another stays there.
 */
export interface Storages {
  readonly studio: Storage;
  /** Whether people can connect their Google Drive here. */
  readonly google: "offered" | "unavailable";
  /** One that someone brought, or null when they did not, or took it back. */
  readonly ownOf: (
    person: string,
    kind: Exclude<StorageKind, "studio">,
  ) => Effect.Effect<Storage | null, Unavailable>;
}

interface Place {
  readonly owner: string;
  readonly storage: StorageKind;
}

/** The storage, or null when its owner took it away. */
export const findStorage = (
  { storages }: Store,
  { owner, storage }: Place,
): Effect.Effect<Storage | null, Unavailable> =>
  storage === "studio"
    ? Effect.succeed(storages.studio)
    : storages.ownOf(owner, storage);

export const needStorage = (store: Store, place: Place) =>
  Effect.flatMap(findStorage(store, place), (found) =>
    found
      ? Effect.succeed(found)
      : Effect.fail(
          new Unavailable({ message: "The storage of its owner is away." }),
        ),
  );

/** Where someone's files go from now on. Those that are there stay. */
export const chooseStorage = (
  { db }: Pick<Store, "db">,
  person: string,
  chosenStorage: StorageKind,
) =>
  Effect.asVoid(
    attempt(() =>
      db
        .insert(people)
        .values({ id: person, chosenStorage })
        .onConflictDoUpdate({
          target: people.id,
          set: { chosenStorage },
          setWhere: eq(people.id, person),
        }),
    ),
  );
