import type { StorageKind } from "@shikanime-studio/boites-sdk/boxes";
import type { Places } from "@shikanime-studio/boites-sdk/contract";
import type { Unavailable } from "@shikanime-studio/vfs";
import type { Store } from "./store";
import { Denied } from "@shikanime-studio/vfs";
import { eq } from "drizzle-orm";
import { Effect } from "effect";
import { people } from "../schema";
import { attempt } from "./attempt";
import { chooseStorage } from "./storages";

/** Where someone's new files can go, which they choose for themselves. */

const findRoom = ({ db }: Store, person: string) =>
  Effect.map(
    attempt(() =>
      db
        .select({ since: people.storageSince, chosen: people.chosenStorage })
        .from(people)
        .where(eq(people.id, person))
        .limit(1),
    ),
    // Who never kept anything here is not known yet.
    ([found]) => found ?? { since: null, chosen: "studio" as const },
  );

const googleNow = Effect.fnUntraced(function* (
  { storages, policy }: Store,
  person: string,
): Effect.fn.Return<Places["google"], Unavailable> {
  if (storages.google === "unavailable") return "unavailable";
  const own = yield* storages.ownOf(person, "google");
  if (!own) return "none";
  // Only Google knows whether the permission still holds. The page doesn't wait
  // for all the times that Google is asked again.
  const answer = Effect.timeout(own.room ?? Effect.void, policy.googlePatience);
  return yield* Effect.match(answer, {
    onFailure: () => "lost" as const,
    onSuccess: () => "connected" as const,
  });
});

export const describePlaces = Effect.fnUntraced(function* (
  store: Store,
  person: string,
): Effect.fn.Return<Places, Unavailable> {
  const [{ since, chosen }, google] = yield* Effect.all(
    [findRoom(store, person), googleNow(store, person)],
    { concurrency: "unbounded" },
  );
  return { google, studio: since === null ? "none" : "room", chosen };
});

/** `Denied` for a storage that they don't have. */
export const choosePlace = Effect.fnUntraced(function* (
  store: Store,
  person: string,
  storage: StorageKind,
) {
  const isTheirs =
    storage === "studio"
      ? (yield* findRoom(store, person)).since !== null
      : (yield* store.storages.ownOf(person, storage)) !== null;
  if (!isTheirs) return yield* new Denied();
  yield* chooseStorage(store, person, storage);
});
