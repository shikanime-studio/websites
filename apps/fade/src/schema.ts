import {
  accounts,
  rateLimits,
  sessions,
  users,
  verifications,
} from "@shikanime-studio/app/auth/tables";

export { accounts, rateLimits, sessions, users, verifications };

export interface Schema extends Record<string, unknown> {
  users: typeof users;
  sessions: typeof sessions;
  accounts: typeof accounts;
  verifications: typeof verifications;
  rateLimits: typeof rateLimits;
}
