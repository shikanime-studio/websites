import { execFile } from "node:child_process";
import { setTimeout } from "node:timers/promises";
import { promisify } from "node:util";

const run = promisify(execFile);

/**
 * Runs a script that changes the local database. The site and the other tests
 * write to the same file, which turns away who comes while it is locked. Nothing
 * was changed then, so it asks again. Any other failure is one.
 */
export async function changeDatabase(
  command: string,
  args: readonly string[],
  tries = 5,
): Promise<void> {
  try {
    await run(command, args);
  } catch (error) {
    const isLocked = String(error).includes("database is locked");
    if (!isLocked || tries <= 1) throw error;
    await setTimeout(500);
    await changeDatabase(command, args, tries - 1);
  }
}
