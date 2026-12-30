/**
 * What an app's own token must allow it to do in Accounts. No person is asked
 * for these: the studio gives them when it registers the app.
 */

/** Tell people something, which is for no one in particular. */
export const newsScope = "accounts.notify";

/** Ask who has a handle, as the pages at one are for everyone. */
export const handlesScope = "accounts.handles.read";
