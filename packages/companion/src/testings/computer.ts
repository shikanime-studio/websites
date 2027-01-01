import type { AssistantId } from "../messages";
import { chmodSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

/** A computer for tests, on which only the named assistants are installed. */

const standIn = fileURLToPath(new URL("agent.ts", import.meta.url));
const cameraProgram = fileURLToPath(new URL("gphoto2.ts", import.meta.url));

export interface ComputerOptions {
  /** Whether the assistants there first want a sign-in. */
  readonly isSignedOut?: boolean;
  /** What they do whatever they are asked, as `agent.ts` has it. */
  readonly does?: string;
  /** Folders of `TestCamera`s. Without any, nothing speaks with cameras. */
  readonly cameras?: ReadonlyArray<string>;
}

/** What a program of that computer is told. */
interface Variables {
  readonly [name: string]: string;
  readonly PATH: string;
  readonly XDG_CONFIG_HOME: string;
}

/** The variables with which a program finds itself on that computer. */
export function makeComputer(
  installed: ReadonlyArray<AssistantId>,
  { isSignedOut = false, does = "", cameras }: ComputerOptions = {},
): Variables {
  const folder = mkdtempSync(join(tmpdir(), "studio-companion-"));
  const programs = join(folder, "programs");
  mkdirSync(programs);
  const put = (name: string, script: string) => {
    const file = join(programs, name);
    writeFileSync(file, `#!/bin/sh\n${script}\n`);
    chmodSync(file, 0o755);
    return file;
  };
  for (const name of installed) put(name, "exit 0");
  if (cameras !== undefined) {
    const run = `"${process.execPath}" --no-warnings "${cameraProgram}"`;
    put("gphoto2", `exec ${run} "${cameras.join(delimiter)}" "$@"`);
  }
  // In place of what speaks ACP for them, which would be fetched.
  const script = join(folder, "does");
  writeFileSync(script, does);
  const signIn = isSignedOut ? "signed-out" : "";
  const adapter = put(
    "adapter",
    `exec "${process.execPath}" --no-warnings "${standIn}" "${script}" ${signIn}`,
  );
  return {
    PATH: [programs, "/usr/bin", "/bin"].join(delimiter),
    STUDIO_CODEX_ADAPTER: adapter,
    STUDIO_CLAUDE_ADAPTER: adapter,
    XDG_CONFIG_HOME: join(folder, "config"),
  };
}
