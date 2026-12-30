import { Settings } from "@shikanime-studio/std";
import { env } from "cloudflare:workers";
import { Config } from "effect";

const setting = Settings.from(env);

/** Signs the sessions of this app. */
export const authSecret = setting(Config.Redacted("BETTER_AUTH_SECRET"));

/** Of the studio's client of Google, which people sign in with. */
export const googleSecret = setting(Config.Redacted("GOOGLE_CLIENT_SECRET"));
