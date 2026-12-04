// Workers builds do not inject Vite variables, so the deployed bundle needs
// canonical fallbacks. Local development can still override them in `.env`.
export const SITE
  = import.meta.env.VITE_SITE
    ?? (import.meta.env.DEV
      ? "http://localhost:3103"
      : "https://sorties.shikanime.studio");

export const ACCOUNTS_SITE
  = import.meta.env.VITE_ACCOUNTS_SITE
    ?? "https://accounts.shikanime.studio";

export const GOOGLE_CLIENT_ID
  = import.meta.env.VITE_PUBLIC_GOOGLE_CLIENT_ID
    ?? "822479462122-ljet576v96iqgknrm813cf2qpg65sbiv.apps.googleusercontent.com";

export const CALENDAR_SCOPES = [
  "https://www.googleapis.com/auth/calendar.freebusy",
  "https://www.googleapis.com/auth/calendar.events",
] as const;

export const SYNC_TTL_MS = 10 * 60 * 1000;

export const DEFAULT_HORIZON_DAYS = 14;
export const DEFAULT_DURATION_MINUTES = 120;

export const DEFAULTS = {
  timezone: "Europe/Paris",
  horizonDays: DEFAULT_HORIZON_DAYS,
  durationMinutes: DEFAULT_DURATION_MINUTES,
} as const;
