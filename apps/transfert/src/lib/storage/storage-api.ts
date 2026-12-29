import { Unavailable } from "@shikanime-studio/vfs";
import { FoldersAccess, layerDriveNetwork } from "@shikanime-studio/vfs/drive";
import { Effect, Schema } from "effect";
import {
  HttpApi,
  HttpApiClient,
  HttpApiEndpoint,
  HttpApiGroup,
} from "effect/http-api";

/** Where someone keeps their files, which they choose for themselves. */

export const StorageSchema = Schema.Struct({
  /**
   * Their Google Drive: `unavailable` where nobody can connect one, `none`
   * until they do, and `lost` when it does not let us in any more.
   */
  google: Schema.Literals(["unavailable", "none", "connected", "lost"]),
  /** Whether they have room in our own storage. */
  studio: Schema.Literals(["none", "room"]),
});
export type Storage = typeof StorageSchema.Type;

/** `Denied` is for who is not signed in. */
export class StorageApi extends HttpApi.make("storage")
  .add(
    HttpApiGroup.make("storage", { topLevel: true })
      .add(
        HttpApiEndpoint.get("storage", "/storage", {
          success: StorageSchema,
          error: Unavailable,
        }),
        HttpApiEndpoint.delete("forgetGoogle", "/storage/google", {
          error: Unavailable,
        }),
      )
      .middleware(FoldersAccess),
  )
  .prefix("/api") {}

/** Of the site `url`, or of this one. */
const connect = (url?: string) =>
  HttpApiClient.make(StorageApi, { baseUrl: url });

export const askStorage = (url?: string) =>
  connect(url).pipe(
    Effect.flatMap((api) => api.storage()),
    Effect.provide(layerDriveNetwork),
  );
export const forgetGoogle = (url?: string) =>
  connect(url).pipe(
    Effect.flatMap((api) => api.forgetGoogle()),
    Effect.provide(layerDriveNetwork),
  );
