import { siteOf } from "@shikanime-studio/sdk/site";

export const SITE = siteOf("accounts", import.meta.env.VITE_SITE);

/** Where the projects are that people share. */
export const FADE_SITE = siteOf("fade", import.meta.env.VITE_FADE_SITE);

/** Where files are sent from, and drives are. */
export const TRANSFERT_SITE = siteOf(
  "transfert",
  import.meta.env.VITE_TRANSFERT_SITE,
);

// Workers builds do not inject Vite variables, so the client is written here.
export const GOOGLE_CLIENT_ID =
  import.meta.env.VITE_PUBLIC_GOOGLE_CLIENT_ID ??
  "822479462122-o330keuviu3urhc4mvfq7k64oo9doser.apps.googleusercontent.com";
