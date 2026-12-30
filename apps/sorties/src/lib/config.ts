import type { SubjectApp } from "@shikanime-studio/app/access/subjects";
import { siteOf } from "@shikanime-studio/app/site";

export const SITE = siteOf("sorties", import.meta.env.VITE_SITE);

export const ACCOUNTS_SITE = siteOf(
  "accounts",
  import.meta.env.VITE_ACCOUNTS_SITE,
);

export const TRANSFERT_SITE = siteOf(
  "transfert",
  import.meta.env.VITE_TRANSFERT_SITE,
);

/** Only linked to: Fade finds the photos in Transfert by itself. */
export const FADE_SITE = siteOf("fade", import.meta.env.VITE_FADE_SITE);

/** The apps with things that a sortie can be about. */
export const SUBJECT_SITES: Readonly<Record<SubjectApp, string>> = {
  reiya: siteOf("reiya", import.meta.env.VITE_REIYA_SITE),
};

export const GOOGLE_CLIENT_ID =
  import.meta.env.VITE_PUBLIC_GOOGLE_CLIENT_ID ??
  "822479462122-ljet576v96iqgknrm813cf2qpg65sbiv.apps.googleusercontent.com";

/**
 * Google gives this key to every browser, so it is no secret. In the Google
 * console, it only works on the address of Sorties. Without it there is no map,
 * and a place is found by its name.
 */
export const GOOGLE_MAPS_KEY =
  import.meta.env.VITE_PUBLIC_GOOGLE_MAPS_KEY ?? "";

/** The end-to-end tests stand in for Google here. */
export const GOOGLE_API =
  (import.meta.env.DEV && import.meta.env.VITE_GOOGLE_API) ||
  "https://www.googleapis.com";
