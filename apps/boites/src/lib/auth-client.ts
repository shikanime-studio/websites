import { studioSession } from "@shikanime-studio/foundation/auth/client";
import { createAuthClient } from "better-auth/client";
import { SITE } from "./config";
import { changesOf, copiesWithFiles } from "./files/kept-here";

export const authClient = createAuthClient({ baseURL: SITE });

export const session = studioSession(authClient, {
  copies: copiesWithFiles,
  changesOf,
});
