import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { appliedIn, askApplied } from "../src/pending-migrations.ts";

const run = promisify(execFile);

/** What a program prints. Fails when it does, and shows what it said. */
export async function answerOf(
  program: string,
  words: readonly string[],
  folder: string,
): Promise<string> {
  try {
    const { stdout } = await run(program, words, { cwd: folder });
    return stdout;
  } catch (error) {
    // Wrangler says what is wrong on stdout.
    if (error instanceof Error && "stdout" in error)
      console.error(error.stdout);
    throw error;
  }
}

export const askWrangler = (folder: string, ...words: string[]) =>
  answerOf("pnpm", ["exec", "wrangler", ...words, "--json"], folder);

/** The migrations that the database of an app had. It only reads. */
export const askMigrations = async (
  folder: string,
  place: "--local" | "--remote",
) =>
  appliedIn(
    await askWrangler(
      folder,
      ...["d1", "execute", "DB", place, "--command", askApplied],
    ),
  );
