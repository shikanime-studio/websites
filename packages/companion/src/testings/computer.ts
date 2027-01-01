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
  /** The folder of a `TestCamera`. Without it, nothing speaks with cameras. */
  readonly camera?: string;
}

/** The variables with which a program finds itself on that computer. */
export function makeComputer(
  installed: ReadonlyArray<AssistantId>,
  { isSignedOut = false, does = "", camera }: ComputerOptions = {},
): Readonly<Record<"PATH" | "XDG_CONFIG_HOME", string>> {
  const folder = mkdtempSync(join(tmpdir(), "studio-companion-"));
  const programs = join(folder, "programs");
  mkdirSync(programs);
  const put = (name: string, script: string) => {
    const file = join(programs, name);
    writeFileSync(file, `#!/bin/sh\n${script}\n`);
    chmodSync(file, 0o755);
  };
  for (const name of installed) put(name, "exit 0");
  if (camera !== undefined) {
    const run = `"${process.execPath}" --no-warnings "${cameraProgram}"`;
    put("gphoto2", `exec ${run} "${camera}" "$@"`);
  }
  // In place of the one that fetches what speaks ACP.
  const script = join(folder, "does");
  writeFileSync(script, does);
  const signIn = isSignedOut ? "signed-out" : "";
  put(
    "npx",
    `exec "${process.execPath}" --no-warnings "${standIn}" "${script}" ${signIn}`,
  );
  return {
    PATH: [programs, "/usr/bin", "/bin"].join(delimiter),
    XDG_CONFIG_HOME: join(folder, "config"),
  };
}
