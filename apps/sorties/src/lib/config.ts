// Workers builds do not inject Vite variables, so the deployed bundle needs
// canonical fallbacks. Local development can still override them in `.env`.
export const SITE
  = import.meta.env.VITE_SITE
    ?? (import.meta.env.DEV
      ? "http://localhost:3103"
      : "https://sorties.shikanime.studio");

/**
 * Identity is the studio Accounts Center, like every other app. What is
 * different here is that the calendar still has to come from Google, so the
 * account carries two providers: `accounts` for who you are, `google` for the
 * free/busy grant.
 */
/**
 * Local development talks to the deployed Accounts Center unless a local one is
 * running: the OIDC discovery document is fetched on every cold start, and a
 * missing local IdP takes the whole provider down with "network connection
 * lost". Override with `VITE_ACCOUNTS_SITE=http://localhost:3101` when working
 * on accounts itself.
 */
export const ACCOUNTS_SITE
  = import.meta.env.VITE_ACCOUNTS_SITE
    ?? "https://accounts.shikanime.studio";

/**
 * The same Google client the other apps use. It is only ever reached through
 * `linkSocial`, never for sign-in, so a user cannot end up with two identities.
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
