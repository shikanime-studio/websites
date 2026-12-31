import type { Heard, Offer } from "./offers";
import { Data } from "effect";

/** Which menu of the browser installs an app, where a page can't do it. */
export type Menu = "browser" | "share" | "file";

export type InstallWay = Data.TaggedEnum<{
  /** It is open as an app of its own, or was installed just now. */
  Installed: object;
  /** The browser lets the page ask. */
  Offered: { readonly offer: Offer };
  /** Only the person can, in this menu. */
  ByHand: { readonly menu: Menu };
  /** The browser has said nothing: it can't, or the app is there already. */
  Untold: object;
}>;
// eslint-disable-next-line ts/no-redeclare
export const InstallWay = Data.taggedEnum<InstallWay>();

/** What a page can see of where it runs. */
export interface Place {
  /** Whether it has a window of its own, without the bars of a browser. */
  readonly display: "app" | "browser";
  readonly userAgent: string;
  /** How many fingers the screen can tell apart. */
  readonly touchPoints: number;
}

const touchApple = /iPhone|iPad|iPod/;
const likeChrome = /Chrome|Chromium|Edg/;
const firefoxOnAndroid = /Android.*Firefox\//;

/** An iPad says that it is a Mac, but no Mac has a screen to touch. */
const isTouchApple = ({ userAgent, touchPoints }: Place) =>
  touchApple.test(userAgent) ||
  (userAgent.includes("Macintosh") && touchPoints > 1);

const isSafari = ({ userAgent }: Place) =>
  userAgent.includes("Safari/") && !likeChrome.test(userAgent);

/** The menu that is known to install apps, if this browser has one. */
export function menuOf(place: Place): Menu | undefined {
  if (isTouchApple(place)) {
    // The window that another app shows a page in has no such menu.
    return place.userAgent.includes("Safari/") ? "share" : undefined;
  }
  if (firefoxOnAndroid.test(place.userAgent)) return "browser";
  return place.userAgent.includes("Macintosh") && isSafari(place)
    ? "file"
    : undefined;
}

/** How the app gets installed here. */
export function wayOf(heard: Heard, place: Place): InstallWay {
  if (place.display === "app" || heard._tag === "Installed")
    return InstallWay.Installed();
  if (heard._tag === "Offered")
    return InstallWay.Offered({ offer: heard.offer });
  const menu = menuOf(place);
  return menu === undefined ? InstallWay.Untold() : InstallWay.ByHand({ menu });
}
