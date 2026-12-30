import type { Access } from "./scopes";

/** How an app is known to the Accounts Center. */
export interface AccountsClient {
  accountsSite: string;
  clientId: string;
  clientSecret: string;
  /** What this app does in others in people's names, and where those live. */
  uses?: { readonly [Name in Access]?: string };
}
