import type { Platform } from "../boites-fixture";
import { makeGoogleContents } from "@shikanime-studio/vfs/google";
import { makeGoogleServer } from "@shikanime-studio/vfs/google-fixture";
import { Effect } from "effect";
import { newPerson, storeOf } from "../boites-fixture";
import { chooseStorage } from "../storages";
import { googleStorage } from "./google-storage";

/** Someone new who brought their Google Drive, with no room in our storage. */
export async function newGoogle(
  platform: Platform,
  options: Parameters<typeof makeGoogleServer>[0] = {},
) {
  const server = makeGoogleServer(options);
  const store = storeOf(platform);
  const person = await newPerson(platform, "none");
  await Effect.runPromise(chooseStorage(store, person, "google"));
  const google = makeGoogleContents({
    token: Effect.succeed("token"),
    fetch: server.fetch,
  });
  return { server, person, storage: googleStorage(store, person, google) };
}
