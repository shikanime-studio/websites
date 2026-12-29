import type { BrowserContext } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { someoneNew } from "@shikanime-studio/config/offline-tests";
import offline, { DriveOwner } from "../../playwright.offline.config";

/** Changes the database of the server, as someone else would. */
export const run = (sql: string, tries = 5): void => {
  const command = ["exec", "wrangler", "d1", "execute", "transfert", "--local"];
  try {
    execFileSync("pnpm", [...command, "--command", sql], { stdio: "pipe" });
  } catch (error) {
    // Another test changes it at this moment.
    if (tries <= 1 || !String(error).includes("SQLITE_BUSY")) throw error;
    run(sql, tries - 1);
  }
};

export const server = {
  baseURL: offline.use?.baseURL ?? "",
  secret: "only-for-the-browser-tests-0123456789",
  run: (sql: string) => run(sql),
};

/** Someone new, who has a drive. Whoever had it before has none any more. */
export async function driveOwner(context: BrowserContext) {
  const person = await someoneNew(context, server);
  run(
    `update user set email = id || '@example.com' where email = '${DriveOwner}';
     update user set email = '${DriveOwner}' where id = '${person.id}';`,
  );
  return person;
}
