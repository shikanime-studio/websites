import { studioSession } from "@shikanime-studio/foundation/auth/client";
import { createAuthClient } from "better-auth/client";
import { SITE } from "./config";
import { changesWithFiles } from "./waiting/kept-files";

export const authClient = createAuthClient({ baseURL: SITE });

export const session = studioSession(authClient, {
  changesOf: changesWithFiles,
});
