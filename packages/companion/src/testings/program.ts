import type { AssistantId } from "../messages";
import type { ComputerOptions } from "./computer";
import { execFileSync, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { join } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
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
  { secret = randomUUID(), ...options }: ProgramOptions = {},
): Promise<Program> {
  execFileSync("pnpm", ["run", "build"], { cwd: folder });
  const program = spawn(
    process.execPath,
    [join(folder, "dist/studio-companion.js")],
    {
      stdio: ["ignore", "pipe", "inherit"],
      env: {
        ...process.env,
        ...makeComputer(installed, options),
        STUDIO_DEVELOPMENT: "true",
        STUDIO_LOCAL_KEY: secret,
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
