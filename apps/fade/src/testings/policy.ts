import { Settings } from "@shikanime-studio/std";
import { Config, Effect } from "effect";
import {
  filesPolicy,
  marketPolicy,
  pagePolicy,
  sharingPolicy,
} from "../lib/policy";

/** What Fade follows when it is told nothing. */
export const usual = Effect.runSync(
  Settings.decided({})(
    Config.all({
      files: filesPolicy,
      market: marketPolicy,
      page: pagePolicy,
      sharing: sharingPolicy,
    }),
  ),
);
