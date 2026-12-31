import type { Store } from "./store";
import * as People from "@shikanime-studio/boites-sdk/people";
import { FADE_SITE } from "./config";
import { remembering } from "./remembering";
import { accountsClient } from "./secrets";

/** Fade has boxes for the people of a project, and says who they are. */
export const peopleOf: Store["peopleOf"] = new Map([
  [
    "fade",
    remembering(
      People.make({
        accounts: accountsClient,
        access: "fade-boxes",
        site: FADE_SITE,
      }),
    ),
  ],
]);
