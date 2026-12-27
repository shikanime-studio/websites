// Workers builds do not inject Vite variables, so the deployed bundle needs
// canonical fallbacks. Local development can still override them in `.env`.
export const SITE =
  import.meta.env.VITE_SITE ??
  (import.meta.env.DEV
    ? "http://localhost:3000"
    : "https://fade.shikanime.studio");

export const ACCOUNTS_SITE =
  import.meta.env.VITE_ACCOUNTS_SITE ??
  (import.meta.env.DEV
    ? "http://localhost:3101"
    : "https://accounts.shikanime.studio");

/** The studio's drive, and the page that shows it. */
export const TRANSFERT_SITE =
  // eslint-disable-next-line dot-notation -- strictest TS4111 demands brackets
  import.meta.env["VITE_TRANSFERT_SITE"] ??
  (import.meta.env.DEV
    ? "http://localhost:5173"
    : "https://transfert.shikanime.studio");

/**
 * Whether Fade offers Google Drive. It is off: without it nobody sees Google
 * Drive, and nothing is loaded from Google.
 */
export const HAS_GOOGLE_DRIVE = import.meta.env.VITE_GOOGLE_DRIVE === "true";

/** The studio's client of Google, which Accounts signs people in with. */
export const GOOGLE_CLIENT_ID =
  import.meta.env.VITE_PUBLIC_GOOGLE_CLIENT_ID ??
  "822479462122-o330keuviu3urhc4mvfq7k64oo9doser.apps.googleusercontent.com";

export const CALLBACK_PATH = "/api/studio/callback";

export const SESSION_COOKIE = "fade_studio";
