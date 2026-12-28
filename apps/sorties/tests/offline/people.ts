import type { BrowserContext } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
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

/**
 * Someone with an account and one sortie, who is signed in in this browser. A
 * build has no sign-in with a password, so the session is put where the server
 * looks for it.
 */
export async function someoneWith(
  context: BrowserContext,
  { title, place }: Sortie,
  { baseURL, secret }: { baseURL: string; secret: string },
): Promise<{ name: string; shareToken: string }> {
  const id = randomUUID();
  const name = `Person ${id.slice(0, 8)}`;
  const token = randomBytes(24).toString("hex");
  const shareToken = createShareToken();
  const now = Math.floor(Date.now() / 1000);
  onServer(
    `insert into user (id, name, email, email_verified, created_at, updated_at)
       values ('${id}', '${name}', '${id}@example.com', 1, ${now}, ${now});
     insert into session (id, token, user_id, expires_at, created_at, updated_at)
       values ('${id}', '${token}', '${id}', ${now + 86_400}, ${now}, ${now});
     insert into sorties (title, location_name, photographer_id, client_id, share_token, created_at, updated_at)
       values (${text(title)}, ${text(place)}, '${id}', '${id}', '${shareToken}', ${now}, ${now});`,
  );
  const signature = createHmac("sha256", secret).update(token).digest("base64");
  await context.addCookies([
    {
      name: "better-auth.session_token",
      value: encodeURIComponent(`${token}.${signature}`),
      url: baseURL,
      httpOnly: true,
    },
  ]);
  return { name, shareToken };
}
