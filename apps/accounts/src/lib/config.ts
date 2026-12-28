import { siteOf } from "@shikanime-studio/app/site";

export const SITE = siteOf("accounts", import.meta.env.VITE_SITE);

/** Where the files of a project are. */
export const TRANSFERT_SITE = siteOf(
  "transfert",
  import.meta.env.VITE_TRANSFERT_SITE,
);

// Workers builds do not inject Vite variables, so the client is written here.
export const GOOGLE_CLIENT_ID =
  import.meta.env.VITE_PUBLIC_GOOGLE_CLIENT_ID ??
  "822479462122-o330keuviu3urhc4mvfq7k64oo9doser.apps.googleusercontent.com";
