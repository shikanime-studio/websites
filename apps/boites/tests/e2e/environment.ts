/** Nothing here is a secret: it only signs the sessions of the tests. */
export const environment = {
  // Wrangler asks before it migrates, unless nobody is there to answer.
  CI: "true",
  BETTER_AUTH_SECRET: "only-for-the-browser-tests-0123456789",
  ACCOUNTS_CLIENT_SECRET: "unused",
  GOOGLE_CLIENT_SECRET: "unused",
};
