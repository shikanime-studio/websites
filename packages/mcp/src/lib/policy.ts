import type { Duration } from "effect";
import { Settings } from "@shikanime-studio/std";
import { Config } from "effect";

/** How a program of the studio signs in, whatever else it does. */
export interface SignInPolicy {
  /** For someone to sign in, once the page for it is open. */
  readonly signIn: Duration.Duration;
  /** For Accounts to answer. */
  readonly accounts: Duration.Duration;
  /** So long before its end a token is renewed, as an app reads it later. */
  readonly margin: Duration.Duration;
  /** Whether the page to sign in on opens by itself. */
  readonly isOpening: boolean;
}

/** To spread in the policy of each program, so that all go by the same. */
export const signInSettings = {
  signIn: Settings.span("STUDIO_SIGN_IN_TIME", "10 minutes"),
  accounts: Settings.span("STUDIO_ACCOUNTS_TIME", "10 seconds"),
  margin: Settings.span("STUDIO_TOKEN_MARGIN", "30 seconds"),
  isOpening: Config.Boolean("STUDIO_OPENS_BROWSER").pipe(
    Config.withDefault(true),
  ),
};

/**
 * What the program decides for itself. Each has a usual value, and the settings
 * of the assistant app that starts the program can say otherwise.
 */
export interface BridgePolicy extends SignInPolicy {
  /** For a tab to prove that it knows the key. */
  readonly greeting: Duration.Duration;
  /** For a tab to answer the assistant. Fade may have to develop a photo. */
  readonly answer: Duration.Duration;
  /** Bytes of one message of a tab, such as a preview of a photo. */
  readonly message: number;
}

export const bridgePolicy: Config.Config<BridgePolicy> = Config.all({
  greeting: Settings.span("STUDIO_GREETING_TIME", "10 seconds"),
  answer: Settings.span("STUDIO_ANSWER_TIME", "60 seconds"),
  message: Settings.size("STUDIO_LARGEST_MESSAGE", 32 * 1024 * 1024),
  ...signInSettings,
});
