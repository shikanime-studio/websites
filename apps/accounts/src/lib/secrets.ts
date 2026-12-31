import { Settings } from "@shikanime-studio/std";
import { env } from "cloudflare:workers";
import { Config } from "effect";

const setting = Settings.from(env);

/** Signs the sessions of this app. */
export const authSecret = setting(Config.Redacted("BETTER_AUTH_SECRET"));

/** Of the studio's client of Google, which people sign in with. */
export const googleSecret = setting(Config.Redacted("GOOGLE_CLIENT_SECRET"));

/** Lets this app start payments at Stripe. */
export const stripeKey = setting(Config.Redacted("STRIPE_SECRET_KEY"));

/** Signs what Stripe tells this app. */
export const stripeWebhookSecret = setting(
  Config.Redacted("STRIPE_WEBHOOK_SECRET"),
);
