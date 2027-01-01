import type { Duration } from "effect";
import type { AssistantId } from "../messages";
import { Settings } from "@shikanime-studio/std";
import { Config, Schema } from "effect";
import { CompanionPort } from "../messages";

/** What the companion decides for itself, each with the variable for it. */
export interface CompanionPolicy {
  /** For a tab to prove that it knows the code. */
  readonly greeting: Duration.Duration;
  /** Bytes of one message of a tab, such as one with a preview of a photo. */
  readonly message: number;
  /** Where it listens. The apps only look at the usual one. */
  readonly port: number;
  /** What speaks ACP for each assistant, as npm names it. */
  readonly adapters: Readonly<Record<AssistantId, string>>;
}

/** A package with its version. Windows hands it to a shell, so nothing else. */
const Package = Schema.String.check(Schema.isPattern(/^[@\w./-]+$/));

const adapter = (name: string, usual: string) =>
  Config.schema(Package, name).pipe(Config.withDefault(usual));

export const companionPolicy: Config.Config<CompanionPolicy> = Config.all({
  greeting: Settings.span("STUDIO_GREETING_TIME", "10 seconds"),
  message: Settings.size("STUDIO_LARGEST_MESSAGE", 32 * 1024 * 1024),
  port: Settings.size("STUDIO_COMPANION_PORT", CompanionPort),
  // In the versions that this was tried with.
  adapters: Config.all({
    codex: adapter(
      "STUDIO_CODEX_ADAPTER",
      "@agentclientprotocol/codex-acp@2.18.0",
    ),
    claude: adapter(
      "STUDIO_CLAUDE_ADAPTER",
      "@agentclientprotocol/claude-agent-acp@0.120.1",
    ),
  }),
});
