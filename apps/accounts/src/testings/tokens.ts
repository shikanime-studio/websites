import type { TestAccounts } from "./accounts";
import { createHash } from "node:crypto";

export interface Given {
  readonly app: string;
  readonly scopes: readonly string[];
  /** A person that it was given to, or nobody: it is the app's own then. */
  readonly person?: string | null;
  readonly isOver?: boolean;
  readonly isRevoked?: boolean;
}

/** A token as Accounts keeps it, given to an app or to a person of it. */
export async function tokenFor(
  accounts: TestAccounts,
  { app, scopes, person = null, isOver = false, isRevoked = false }: Given,
): Promise<string> {
  const token = crypto.randomUUID();
  const now = Math.floor(Date.now() / 1000);
  await accounts.query(
    `insert into oauth_access_token
      (id, token, client_id, user_id, scopes, expires_at, created_at, revoked)
     values (?, ?, ?, ?, ?, ?, ?, ?)`,
    token,
    createHash("sha256").update(token).digest("base64url"),
    app,
    person,
    JSON.stringify(scopes),
    now + (isOver ? -60 : 600),
    now,
    isRevoked ? now : null,
  );
  return token;
}
