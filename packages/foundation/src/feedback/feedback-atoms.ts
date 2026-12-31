import type { SiteName } from "@shikanime-studio/sdk/site";
import type { ReplyEmail } from "@shikanime-studio/support-sdk/feedback";
import {
  introductionPath,
  IntroductionRpcs,
} from "@shikanime-studio/accounts-sdk/introduction";
import { studioRpc } from "@shikanime-studio/sdk/rpc-client";
import { siteOf } from "@shikanime-studio/sdk/site";
import {
  feedbackPath,
  FeedbackRpcs,
} from "@shikanime-studio/support-sdk/feedback";
import { Effect, Layer } from "effect";
import { family } from "effect/reactivity/Atom";

/** The cookies of Accounts say who is there, on the page of any app. */
const withCookies: typeof fetch = (input, init) =>
  fetch(input, { ...init, credentials: "include" });

const { call: askAccounts } = studioRpc(
  "studio/Introduction",
  IntroductionRpcs,
  () => withCookies,
  Layer.empty,
  `${siteOf("accounts")}${introductionPath}`,
);

/**
 * What shows Support that `email` is really there. Null when Accounts can't say
 * so: they are signed out there, or are someone else.
 */
const introductionOf = (email: string) =>
  askAccounts((accounts) => accounts("introduce", { to: "support" })).pipe(
    Effect.map((introduced) =>
      introduced.email === email ? introduced.token : null,
    ),
    // The address of who is signed in goes along then, as for a stranger.
    Effect.catchCause((cause) =>
      Effect.logWarning("Accounts introduced nobody", cause).pipe(
        Effect.as(null),
      ),
    ),
  );

export interface Asked {
  readonly app: SiteName;
  readonly message: string;
  /** Where the answer goes, when no account is known. */
  readonly replyEmail: (typeof ReplyEmail)["Type"] | null;
  /** The email address of who is signed in, or null. */
  readonly user: string | null;
}

/** On its own pages, Support knows who is there by its own cookies. */
const isPageOf = (site: string) => window.location.origin === site;

/** What sends feedback to Support, by where Support is. Gives their ticket. */
export const sendFeedbackAt = family((supportSite: string) => {
  const { Client } = studioRpc(
    "studio/Feedback",
    FeedbackRpcs,
    // Cookies go to Support from its own pages, and from no other.
    () => (input, init) =>
      fetch(input, { ...init, credentials: "same-origin" }),
    Layer.empty,
    `${supportSite}${feedbackPath}`,
  );
  return Client.runtime.fn(({ user, replyEmail, ...written }: Asked) =>
    Effect.gen(function* () {
      const support = yield* Client;
      const token =
        user === null || isPageOf(supportSite)
          ? null
          : yield* introductionOf(user);
      return yield* support(
        "sendFeedback",
        { ...written, replyEmail },
        { headers: token === null ? {} : { authorization: `Bearer ${token}` } },
      );
    }),
  );
});
