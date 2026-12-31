import type { Platform } from "./platform";
import { makeGoogleContents } from "@shikanime-studio/vfs/google";
import { makeGoogleServer } from "@shikanime-studio/vfs/testings/google";
import { Effect } from "effect";
import { googleStorage } from "../lib/google/google-storage";
import { chooseStorage } from "../lib/storages";
import { newPerson, storeOf } from "./stores";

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
