import { oauthProviderClient } from "@better-auth/oauth-provider/client";
import { studioSession } from "@shikanime-studio/app/auth/client";
import { createAuthClient } from "better-auth/client";
import { oneTapClient } from "better-auth/client/plugins";
import { GOOGLE_CLIENT_ID, SITE } from "./config";
import { forgetDrafts } from "./draft";

export const authClient = createAuthClient({
  baseURL: SITE,
  plugins: [
    oauthProviderClient(),
    oneTapClient({
      clientId: GOOGLE_CLIENT_ID,
    }),
  ],
});

export const session = studioSession(authClient, {
  forget: () => {
    forgetDrafts(window.sessionStorage);
  },
});
