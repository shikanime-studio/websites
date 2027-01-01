import type { AssistantId } from "../messages";
import type { ComputerOptions } from "./computer";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { developmentSite } from "@shikanime-studio/design/ports";
import { CompanionPort } from "../messages";
import { findProgram, keepSignIn } from "./built";
import { makeComputer } from "./computer";

/** The program itself, for tests of a page and for the browser tests. */

/** Where the tests reach it from. */
export const site = developmentSite("fade");

export interface Program {
  readonly port: number;
  /** What the page has to know too. */
  readonly secret: string;
  /** What it keeps of a sign-in. */
  readonly kept: string;
  /** All that it said until now. */
  readonly said: () => string;
  readonly stop: () => Promise<void>;
}

export interface ProgramOptions extends ComputerOptions {
  readonly secret?: string;
  /** Whether nobody signed in on that computer yet. */
  readonly isNew?: boolean;
  /** Where it listens. With 0, where nothing else does. */
  readonly port?: number;
  /** Other settings, as `policy.rs` names them. */
  readonly settings?: Readonly<Record<string, string>>;
}

const Port = /127\.0\.0\.1:(\d+)/;

/** Starts it on a computer with these assistants, which are stand-ins. */
export async function startProgram(
  installed: ReadonlyArray<AssistantId>,
  {
    secret = randomBytes(32).toString("hex"),
    isNew = false,
    port = CompanionPort,
    settings,
    ...options
  }: ProgramOptions = {},
): Promise<Program> {
  const computer = makeComputer(installed, options);
  const kept = keepSignIn(computer.XDG_CONFIG_HOME, secret, isNew);
  const program = spawn(findProgram(), {
    stdio: ["ignore", "pipe", "inherit"],
    env: {
      ...computer,
      STUDIO_OPENS_BROWSER: "false",
      ...settings,
      STUDIO_COMPANION_PORT: String(port),
      STUDIO_FADE: site,
    },
  });
  let said = "";
  program.stdout.on("data", (part) => (said += String(part)));
  // It says so once it listens.
  await once(program.stdout, "data");
  return {
    ...{ secret, kept, said: () => said },
    port: Number(Port.exec(said)?.[1]),
    stop: async () => {
      const gone = once(program, "exit");
      program.kill();
      await gone;
    },
  };
}
