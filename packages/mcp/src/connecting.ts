import type { SiteOfApp, ToolApp } from "./apps";
import type { Bridge } from "./bridge";
import type { LocalKey } from "./local-key";
import { Effect } from "effect";
import { apps } from "./apps";
import { programHash } from "./messages";

/** What an assistant tells the user while an app is not connected. */

const openPage = (title: string, page: string) =>
  `${title} is not open. Ask the user to open ${page} in a browser on this computer, signed in with their studio account, and to keep it open. If the browser asks, they allow it to reach programs on this computer. ${title} can also be open on another device, such as a phone: there, the user opens the section Assistant in its settings once. Then try again.`;

const signInFirst = (title: string, link: string) =>
  `${title} is not connected. The user has to sign in with their studio account first. A page for it was opened in their browser, and is at ${link} too. It goes on to ${title}. Ask the user to allow the access and keep ${title} open. If the browser asks, they allow it to reach programs on this computer. Then try again.`;

const signInAgain = (title: string, link: string) =>
  `${title} is open, but signed in to another account than this program, or the access of this program was removed. Ask the user to sign in again, on the page that was opened in their browser, which is at ${link} too. Then try again.`;

const noSignIn = (title: string) =>
  `${title} is not connected, and this program could not open a page to sign in on. Ask the user to start the assistant again.`;

/** Says what is missing now, and begins the sign-in when that is it. */
export const howToConnect =
  (
    siteOfApp: SiteOfApp,
    key: LocalKey["Service"],
    bridges: Bridge["Service"],
  ) =>
  (app: ToolApp): Effect.Effect<string> =>
    Effect.gen(function* () {
      const { title, settings } = apps[app];
      const page = `${siteOfApp(app)}${settings}?section=assistant${programHash}`;
      const isOther = yield* bridges[app].isOther;
      if ((yield* key.kept) !== null && !isOther) {
        return openPage(title, page);
      }
      const say = isOther ? signInAgain : signInFirst;
      return yield* key.signIn(page).pipe(
        Effect.map((link) => say(title, link)),
        Effect.catch((error) =>
          Effect.as(
            Effect.logError("No port to sign in on:", error),
            noSignIn(title),
          ),
        ),
      );
    });
