import { siteOf } from "@shikanime-studio/app/site";

export const SITE = siteOf("fade", import.meta.env.VITE_SITE);

export const ACCOUNTS_SITE = siteOf(
  "accounts",
  import.meta.env.VITE_ACCOUNTS_SITE,
);

/** The studio's drive, and the page that shows it. */
export const TRANSFERT_SITE = siteOf(
  "transfert",
  import.meta.env.VITE_TRANSFERT_SITE,
);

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
