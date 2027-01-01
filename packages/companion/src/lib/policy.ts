import type { SignInPolicy } from "@shikanime-studio/mcp/policy";
import type { Duration } from "effect";
import type { AssistantId } from "../messages";
import { signInSettings } from "@shikanime-studio/mcp/policy";
import { Settings } from "@shikanime-studio/std";
import { Config, Schema } from "effect";
import { CompanionPort } from "../messages";

/** What the companion decides for itself, each with the variable for it. */
export interface CompanionPolicy extends SignInPolicy {
  /** For a tab to prove that it knows the key. */
  readonly greeting: Duration.Duration;
  /** Bytes of one message of a tab, such as one with a preview of a photo. */
  readonly message: number;
  /** Where it listens. The apps only look at the usual one. */
  readonly port: number;
  /** What speaks ACP for each assistant, as npm names it. */
  readonly adapters: Readonly<Record<AssistantId, string>>;
  readonly camera: CameraPolicy;
}

/** A package with its version. Windows hands it to a shell, so nothing else. */
const Package = Schema.String.check(Schema.isPattern(/^[@\w./-]+$/));

const adapter = (name: string, usual: string) =>
  Config.schema(Package, name).pipe(Config.withDefault(usual));

/** How it waits for the photos of a camera. */
export interface CameraPolicy {
  /** The program that speaks with cameras, in a folder of the `PATH`. */
  readonly program: string;
  /** Between two looks for one. */
  readonly round: Duration.Duration;
  /** A camera that another program has is refused sooner than this. */
  readonly settled: Duration.Duration;
  /** For a file to have its name, once that was said. */
  readonly named: Duration.Duration;
  /** Between two looks for that name. */
  readonly look: Duration.Duration;
  /** Bytes of a photo in one message. */
  readonly part: number;
}

const cameraPolicy: Config.Config<CameraPolicy> = Config.all({
  program: Config.String("STUDIO_CAMERA_PROGRAM").pipe(
    Config.withDefault("gphoto2"),
  ),
  round: Settings.span("STUDIO_CAMERA_ROUND", "2 seconds"),
  settled: Settings.span("STUDIO_CAMERA_SETTLED", "1500 millis"),
  named: Settings.span("STUDIO_CAMERA_NAMED", "5 seconds"),
  look: Settings.span("STUDIO_CAMERA_LOOK", "10 millis"),
  part: Settings.size("STUDIO_CAMERA_PART", 1024 * 1024),
});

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
  camera: cameraPolicy,
  ...signInSettings,
});
