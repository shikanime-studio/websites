// Workers builds do not inject Vite variables, so the deployed bundle needs
// canonical fallbacks. Local development can still override them in `.env`.
export const SITE
  = import.meta.env.VITE_SITE
    ?? (import.meta.env.DEV
      ? "http://localhost:3103"
      : "https://sorties.shikanime.studio");

/**
 * Sorties signs in with Google directly rather than through the Accounts
 * Center: the calendar grant is the whole point, so one consent has to cover
 * identity *and* free/busy. A second hop would be a click nobody needs.
 */
export const GOOGLE_CLIENT_ID
  = import.meta.env.VITE_PUBLIC_GOOGLE_CLIENT_ID
    ?? "822479462122-ljet576v96iqgknrm813cf2qpg65sbiv.apps.googleusercontent.com";

/** Free/busy only — event titles never leave Google. */
export const CALENDAR_SCOPES = [
  "https://www.googleapis.com/auth/calendar.freebusy",
  "https://www.googleapis.com/auth/calendar.events",
] as const;

/** How long a cached availability read stays fresh before a page visit re-syncs. */
export const SYNC_TTL_MS = 10 * 60 * 1000;

/** The planning window a new sortie opens with. */
export const DEFAULT_HORIZON_DAYS = 14;
export const DEFAULT_DURATION_MINUTES = 120;

/** Convenience for the "new sortie" form: today, in the app's default zone. */
export const DEFAULTS = {
  timezone: "Europe/Paris",
  horizonDays: DEFAULT_HORIZON_DAYS,
  durationMinutes: DEFAULT_DURATION_MINUTES,
} as const;
