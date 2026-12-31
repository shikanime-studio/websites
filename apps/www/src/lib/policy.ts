import { Settings } from "@shikanime-studio/std";
import { Config } from "effect";

/** What the site decides for itself, with the variable that changes it. */
export const sessionPolicy = Config.all({
  /** How long Accounts has to say who is here. Set when the site is built. */
  patience: Settings.span("VITE_SESSION_PATIENCE", "10 seconds"),
});
