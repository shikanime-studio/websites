import type { BrowserContext } from "@playwright/test";
import type { TestedServer } from "@shikanime-studio/config/offline-tests";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { someoneNew } from "@shikanime-studio/config/offline-tests";
import { createShareToken } from "../../src/lib/sortie/sharing";

export interface Sortie {
  title: string;
  place: string;
}

const text = (value: string) => `'${value.replaceAll("'", "''")}'`;

/** Changes the database of the server, as someone else would. */
export function onServer(sql: string): void {
  const command = ["exec", "wrangler", "d1", "execute", "sorties", "--local"];
  execFileSync("pnpm", [...command, "--command", sql], { stdio: "pipe" });
}

/** Someone with an account and one sortie, who is signed in in this browser. */
export async function someoneWith(
  context: BrowserContext,
  { title, place }: Sortie,
  server: Omit<TestedServer, "run">,
): Promise<{ name: string; shareToken: string }> {
  const { id, name } = await someoneNew(context, { ...server, run: onServer });
  const shareToken = createShareToken();
  const now = Math.floor(Date.now() / 1000);
  onServer(
    `insert into sortie (id, title, location_name, photographer_id, client_id, share_token, created_at, updated_at)
       values ('${randomUUID()}', ${text(title)}, ${text(place)}, '${id}', '${id}', '${shareToken}', ${now}, ${now});`,
  );
  return { name, shareToken };
}
