import { googleHere, standIn } from "@shikanime-studio/config/stand-in";
import { GoogleSite } from "@shikanime-studio/vfs/google";
import { makeGoogleServer } from "@shikanime-studio/vfs/testings/google";

/** What the stand-in takes for a permission. */
export const GoogleToken = "token";

/** A Google Drive for one test. */
export async function startGoogle() {
  const google = makeGoogleServer({ token: GoogleToken });
  const stop = await standIn({
    site: GoogleSite,
    here: googleHere,
    fetch: google.fetch,
  });
  return { google, stop };
}
