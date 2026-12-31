import { studioSession } from "@shikanime-studio/foundation/auth/client";
import { createAuthClient } from "better-auth/client";
import { SITE } from "./config";

export const authClient = createAuthClient({ baseURL: SITE });

export const session = studioSession(authClient);
