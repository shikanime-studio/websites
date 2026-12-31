import type { AppName } from "@shikanime-studio/design/ports";
import { execFile } from "node:child_process";
import { setTimeout } from "node:timers/promises";
import { promisify } from "node:util";

const run = promisify(execFile);

const locked = /database is locked|SQLITE_BUSY/;

export interface Script {
  readonly command: string;
  readonly args: readonly string[];
  /** Where it runs: here, unless it says so. */
  readonly cwd?: string;
}

/**
 * Runs a script that changes the local database. The site and the other tests
 * write to the same file, which turns away who comes while it is locked. Nothing
 * was changed then, so it asks again. Any other failure is one.
 */
export async function changeDatabase(
  { command, args, cwd = "." }: Script,
  tries = 5,
): Promise<void> {
  try {
    await run(command, args, { cwd });
  } catch (error) {
    if (tries <= 1 || !locked.test(String(error))) throw error;
    await setTimeout(500);
    await changeDatabase({ command, args, cwd }, tries - 1);
  }
}

/** Changes the local database of an app from any of them, as someone else would. */
export const changeRows = (app: AppName, sql: string) =>
  changeDatabase({
    command: "pnpm",
    args: [
      ...["exec", "wrangler", "d1", "execute", app, "--local"],
      ...["--command", sql],
    ],
    cwd: `../${app}`,
  });
