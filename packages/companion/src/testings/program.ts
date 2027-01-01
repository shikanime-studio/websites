import type { AssistantId } from "../messages";
import type { ComputerOptions } from "./computer";
import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { join } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { keepSignIn } from "@shikanime-studio/mcp/testings/kept";
import { makeComputer } from "./computer";

/** The program itself, for the browser tests. */

const folder = fileURLToPath(new URL("../..", import.meta.url));

export interface Program {
  /** What the page has to know too. */
  readonly secret: string;
  readonly stop: () => Promise<void>;
}

export interface ProgramOptions extends ComputerOptions {
  readonly secret?: string;
}

/** Starts it on a computer with these assistants, which are stand-ins. */
export async function startProgram(
  installed: ReadonlyArray<AssistantId>,
  { secret = randomBytes(32).toString("hex"), ...options }: ProgramOptions = {},
): Promise<Program> {
  execFileSync("pnpm", ["run", "build"], { cwd: folder });
  const computer = makeComputer(installed, options);
  keepSignIn(computer.XDG_CONFIG_HOME, secret);
  const program = spawn(
    process.execPath,
    [join(folder, "dist/studio-companion.js")],
    {
      stdio: ["ignore", "pipe", "inherit"],
      env: {
        ...process.env,
        ...computer,
        STUDIO_DEVELOPMENT: "true",
        STUDIO_OPENS_BROWSER: "false",
      },
    },
  );
  // It says so once it listens.
  await once(program.stdout, "data");
  return {
    secret,
    stop: async () => {
      const gone = once(program, "exit");
      program.kill();
      await gone;
    },
  };
}
