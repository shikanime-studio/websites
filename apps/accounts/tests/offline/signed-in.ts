import type { BrowserContext } from "@playwright/test";
import { someoneNew } from "@shikanime-studio/config/offline-tests";
import offline from "../../playwright.offline.config";
import { changeDatabase } from "../e2e/local-database";
import { secret } from "./secret";

/** Changes the database of the server, as someone else would. */
export const change = (sql: string) =>
  changeDatabase("pnpm", [
    ...["exec", "wrangler", "d1", "execute", "accounts", "--local"],
    ...["--command", sql],
  ]);

export const baseURL = offline.use?.baseURL ?? "";

/** Someone new, who is signed in in this browser. */
export async function signedIn(context: BrowserContext) {
  const statements: string[] = [];
  const someone = await someoneNew(context, {
    baseURL,
    secret,
    run: (sql) => void statements.push(sql),
  });
  await change(statements.join("\n"));
  return someone;
}
