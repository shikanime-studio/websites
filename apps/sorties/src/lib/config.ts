// Workers builds do not inject Vite variables, so the deployed bundle needs
// canonical fallbacks. Local development can still override them in `.env`.
export const SITE =
  import.meta.env.VITE_SITE ??
  (import.meta.env.DEV
    ? "http://localhost:5173"
    : "https://sorties.shikanime.studio");

export const ACCOUNTS_SITE =
  import.meta.env.VITE_ACCOUNTS_SITE ??
  (import.meta.env.DEV
    ? "http://localhost:3101"
    : "https://accounts.shikanime.studio");

export const GOOGLE_CLIENT_ID =
  import.meta.env.VITE_PUBLIC_GOOGLE_CLIENT_ID ??
  "822479462122-ljet576v96iqgknrm813cf2qpg65sbiv.apps.googleusercontent.com";

/** The end-to-end tests stand in for Google here. */
export const GOOGLE_API =
  (import.meta.env.DEV && import.meta.env.VITE_GOOGLE_API) ||
  "https://www.googleapis.com";
