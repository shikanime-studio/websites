import * as QuietRpc from "@shikanime-studio/std/rpc";
import { ReadErrors } from "@shikanime-studio/vfs";
import { Schema } from "effect";
import { RpcGroup } from "effect/rpc";
import { AccountsId, BoxAccess, BoxRpcs, StorageSchema } from "./boxes";

/** What the page of Boites asks its server, on top of what any app may ask. */

/** Where someone's new files can go, and where they go now. */
export const PlacesSchema = Schema.Struct({
  /**
   * Their Google Drive: `unavailable` where nobody can connect one, `none`
   * until they do, and `lost` when it does not let us in any more.
   */
  google: Schema.Literals(["unavailable", "none", "connected", "lost"]),
  /** Whether they have room in our own storage. */
  studio: Schema.Literals(["none", "room"]),
  chosen: StorageSchema,
});
export type Places = typeof PlacesSchema.Type;

/** The room that the boxes of each app take of someone's. */
export const AppsSchema = Schema.Array(
  Schema.Struct({
    app: AccountsId,
    used: Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)),
  }),
);
export type Apps = typeof AppsSchema.Type;

const ReadError = Schema.Union(ReadErrors);

class PageRpcs extends RpcGroup.make(
  /** The apps that keep files for this person, and never what those are. */
  QuietRpc.make("apps", { success: AppsSchema, error: ReadError }),
  QuietRpc.make("places", { success: PlacesSchema, error: ReadError }),
  /** Where new files go from now on. Those that are there stay. */
  QuietRpc.make("choosePlace", {
    payload: { storage: StorageSchema },
    error: ReadError,
  }),
  /** Files in it stay there, and can't be read here until it is back. */
  QuietRpc.make("forgetGoogle", { error: ReadError }),
).middleware(BoxAccess) {}

export class BoitesRpcs extends BoxRpcs.merge(PageRpcs) {}
