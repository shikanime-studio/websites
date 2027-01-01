import { Settings } from "@shikanime-studio/std";
import { told } from "../platform";

/** Reads a policy as this Worker was told it. */
export const decided = Settings.decided(told);
