import type { AssistantId } from "../messages";
import type { ComputerOptions } from "./computer";
import { execFileSync, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { developmentSite } from "@shikanime-studio/design/ports";
import { Option, Schema } from "effect";
import { CompanionPort } from "../messages";
import { makeComputer } from "./computer";

/** The program itself, for tests of a page and for the browser tests. */

const folder = fileURLToPath(new URL("../..", import.meta.url));

/** Where the tests reach it from. */
export const site = developmentSite("fade");

export interface Program {
  readonly port: number;
  /** What the page has to know too. */
  readonly secret: string;
  readonly stop: () => Promise<void>;
}

export interface ProgramOptions extends ComputerOptions {
  readonly secret?: string;
  /** Where it listens. With 0, where nothing else does. */
  readonly port?: number;
  /** Other settings, as `policy.rs` names them. */
  readonly settings?: Readonly<Record<string, string>>;
}

const Artifact = Schema.fromJsonString(
  Schema.Struct({ executable: Schema.String }),
);
const readArtifact = Schema.decodeUnknownOption(Artifact);

let built: string | undefined;

/** The program, built now unless `STUDIO_COMPANION_PROGRAM` names one. */
export function findProgram(): string {
  const { STUDIO_COMPANION_PROGRAM: named } = process.env;
  if (named !== undefined) return named;
  const said = execFileSync(
    "cargo",
    ["build", "--locked", "--message-format", "json"],
    {
      ...{ cwd: folder, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
      stdio: ["ignore", "pipe", "inherit"],
    },
  );
  const all = said.split("\n").map((line) => readArtifact(line));
  return Option.getOrThrow(Option.firstSomeOf(all)).executable;
}

const Port = /127\.0\.0\.1:(\d+)/;

/** Starts it on a computer with these assistants, which are stand-ins. */
export async function startProgram(
  installed: ReadonlyArray<AssistantId>,
  {
    secret = randomUUID(),
    port = CompanionPort,
    settings,
    ...options
  }: ProgramOptions = {},
): Promise<Program> {
  built ??= findProgram();
  const program = spawn(built, {
    stdio: ["ignore", "pipe", "inherit"],
    env: {
      ...makeComputer(installed, options),
      ...settings,
      STUDIO_COMPANION_PORT: String(port),
      STUDIO_FADE: site,
      STUDIO_LOCAL_KEY: secret,
    },
  });
  // It says so once it listens.
  const said: ReadonlyArray<unknown> = await once(program.stdout, "data");
  return {
    secret,
    port: Number(Port.exec(String(said[0]))?.[1]),
    stop: async () => {
      const gone = once(program, "exit");
      program.kill();
      await gone;
    },
  };
}
