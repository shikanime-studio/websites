import type { SiteName } from "@shikanime-studio/sdk/site";
import { Option, Schema } from "effect";

/** The apps that people can sign in to with one tap, by their client's id. */
export const oneTapApps = {
  accounts: "Accounts",
  boites: "Boites",
  fade: "Fade",
  links: "Links",
  reiya: "Reiya",
  sorties: "Sorties",
  support: "Support",
  transfert: "Transfert",
} as const satisfies Record<SiteName, string>;

/** No prompt is taller. What asks for more would cover the app. */
const tallest = 480;

const Message = Schema.Struct({
  studioOneTap: Schema.Union([
    /** How much room the prompt needs, and none while it shows nothing. */
    Schema.Struct({ height: Schema.Number }),
    /** Accounts knows who it is now, and the app can ask. */
    Schema.Struct({ isSignedIn: Schema.Literal(true) }),
  ]),
});

export type OneTapMessage = (typeof Message)["Type"]["studioOneTap"];

/**
 * What the prompt of Accounts tells the app around it. Nothing in it says who
 * someone is.
 */
export function writeOneTapMessage(message: OneTapMessage): unknown {
  return { studioOneTap: message };
}

/** Pages get messages from everywhere, so anything else is `null`. */
export function readOneTapMessage(data: unknown): OneTapMessage | null {
  return Option.match(Schema.decodeUnknownOption(Message)(data), {
    onNone: () => null,
    onSome: ({ studioOneTap: message }) =>
      "height" in message
        ? {
            height: Number.isNaN(message.height)
              ? 0
              : Math.min(Math.max(message.height, 0), tallest),
          }
        : message,
  });
}

/** Where the prompt for an app is. */
export function oneTapPage(accountsSite: string, app: SiteName): string {
  return `${accountsSite}/one-tap?app=${app}`;
}
