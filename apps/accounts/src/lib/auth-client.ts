import { oauthProviderClient } from "@better-auth/oauth-provider/client";
import { studioSession } from "@shikanime-studio/foundation/auth/client";
import { createAuthClient } from "better-auth/client";
import {
  adminClient,
  oneTapClient,
  usernameClient,
} from "better-auth/client/plugins";
import { GOOGLE_CLIENT_ID, SITE } from "./config";
import { forgetDrafts } from "./draft";
import { access, roles } from "./roles";

/** The part of the page that Google puts its prompt in. */
export const GOOGLE_PROMPT_ID = "google-prompt";

export const authClient = createAuthClient({
  baseURL: SITE,
  plugins: [
    oauthProviderClient(),
    adminClient({ ac: access, roles }),
    usernameClient({ displayUsername: false }),
    oneTapClient({
      clientId: GOOGLE_CLIENT_ID,
      // Asked once: who closes the prompt does not want it again.
      promptOptions: { maxAttempts: 0 },
      additionalOptions: {
        use_fedcm_for_prompt: true,
        // Where the browser has no prompt of its own, Google draws one here.
        prompt_parent_id: GOOGLE_PROMPT_ID,
      },
    }),
  ],
});

export const session = studioSession(authClient, {
  forget: () => {
    forgetDrafts(window.sessionStorage);
  },
});
