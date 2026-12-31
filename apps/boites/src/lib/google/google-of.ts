import type { Store } from "../store";
import type { Permission } from "./google-account";
import { Unavailable } from "@shikanime-studio/vfs";
import { makeGoogleContents } from "@shikanime-studio/vfs/google";
import { Effect } from "effect";
import { createAuth } from "../auth";
import { GOOGLE_API } from "../config";
import { findGoogle } from "./google-account";
import { googleStorage } from "./google-storage";

/** Better Auth renews it when it is old, and throws when it was taken back. */
const tokenFor = ({ id, userId }: Permission) =>
  Effect.tryPromise({
    try: async () =>
      (
        await createAuth().api.getAccessToken({
          body: { accountId: id, userId },
        })
      ).accessToken,
    catch: () => new Unavailable({ message: "Google gave no permission." }),
  });

/** The Google Drive of someone, or null for who connected none. */
export const googleOf = (store: Pick<Store, "db" | "policy">, person: string) =>
  Effect.map(findGoogle(store, person), (permission) =>
    permission === null
      ? null
      : googleStorage(
          store,
          person,
          makeGoogleContents({ url: GOOGLE_API, token: tokenFor(permission) }),
        ),
  );
