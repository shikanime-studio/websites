/**
 * The cookies of Accounts say who is asking, as every app of the studio is on
 * its domain. A call goes on when the page it was made from is left.
 */
export const sendToAccounts: typeof fetch = (input, init) =>
  fetch(input, { ...init, credentials: "include", keepalive: true });
