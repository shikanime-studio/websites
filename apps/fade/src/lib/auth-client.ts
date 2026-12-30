import { studioSession } from "@shikanime-studio/app/auth/client";
import { createAuthClient } from "better-auth/client";
import { SITE } from "./config";

/** Fade works without an account too: then there is no one. */
export const session = studioSession(createAuthClient({ baseURL: SITE }));
