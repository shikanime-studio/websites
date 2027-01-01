import type { Duration } from "effect";
import { Settings } from "@shikanime-studio/std";
import { Config } from "effect";

/**
 * What the program decides for itself. Each has a usual value, and the settings
 * of the assistant app that starts the program can say otherwise.
 */
export interface BridgePolicy {
  /** For a tab to prove that it knows the code. */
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
});
