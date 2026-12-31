import { execFileSync } from "node:child_process";

const command = ["exec", "wrangler", "d1", "execute", "transfert", "--local"];

/** Changes the database of the server, as someone else would. */
export function change(sql: string, tries = 5): void {
  try {
    execFileSync("pnpm", [...command, "--command", sql], { stdio: "pipe" });
  } catch (error) {
    // Another test changes it at this moment.
    if (tries <= 1 || !String(error).includes("SQLITE_BUSY")) throw error;
    change(sql, tries - 1);
  }
}
