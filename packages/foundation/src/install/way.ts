import type { Heard, Offer } from "./offers";
import { Data } from "effect";

export type InstallWay = Data.TaggedEnum<{
  /** It is open as an app of its own, or was installed just now. */
  Installed: object;
  /** The browser lets the page ask, so one press installs it. */
  Offered: { readonly offer: Offer };
  /** Nothing a page can do: then it says nothing either. */
  Nowhere: object;
}>;
// eslint-disable-next-line ts/no-redeclare
export const InstallWay = Data.taggedEnum<InstallWay>();

/** Whether the page has a window of its own, without the bars of a browser. */
export type Display = "app" | "browser";

/** How the app gets installed here. */
export function wayOf(heard: Heard, display: Display): InstallWay {
  if (display === "app" || heard._tag === "Installed")
    return InstallWay.Installed();
  return heard._tag === "Offered"
    ? InstallWay.Offered({ offer: heard.offer })
    : InstallWay.Nowhere();
}
