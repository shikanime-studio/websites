import { changeDatabase } from "@shikanime-studio/config/local-database";

/** What the studio runs by hand, on the local database. */
const run = (script: string, options: readonly string[]) =>
  changeDatabase({
    command: "node",
    args: [`scripts/${script}.mjs`, ...options, "--local"],
  });

/** Gives someone a role in the studio. */
export const giveRole = (email: string, role: string) =>
  run("give-role", ["--email", email, "--role", role]);

/** Makes an app known to Accounts, and writes its secret to a file. */
export const registerClient = (
  id: string,
  out: string,
  options: readonly string[],
) => run("register-client", ["--id", id, "--out", out, ...options]);

/** Makes an app without a secret known, as a program on a computer is. */
export const registerPublicClient = (id: string, redirect: string) =>
  run("register-client", ["--id", id, "--redirect", redirect, "--public"]);
