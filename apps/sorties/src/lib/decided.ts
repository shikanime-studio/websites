import { Settings } from "@shikanime-studio/std";
import { env } from "cloudflare:workers";

/** Reads a policy as this Worker was told it. */
export const decided = Settings.decided(env);
