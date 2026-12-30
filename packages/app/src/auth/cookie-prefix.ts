/**
 * How the cookies of an app start. In development every app is on localhost,
 * whose ports share their cookies: signing in to one would sign out of Accounts.
 */
export const cookiePrefixOf = (site: string): string =>
  import.meta.env.DEV ? `studio-${new URL(site).port}` : "better-auth";
