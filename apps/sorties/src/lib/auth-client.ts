import { studioSession } from "@shikanime-studio/app/auth/client";
import { createAuthClient } from "better-auth/client";
import { SITE } from "./config";
import { forgetDrafts } from "./draft";

export const authClient = createAuthClient({ baseURL: SITE });

export const session = studioSession(authClient, {
  forget: () => {
    forgetDrafts(window.sessionStorage);
  },
});
