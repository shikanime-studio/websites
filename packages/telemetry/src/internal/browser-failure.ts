import type { Option } from "effect";
import { Schema } from "effect";
import { MostFrames } from "./scrub";

/** As in code: a word that someone wrote could be anything. */
const Kind = Schema.String.check(Schema.isPattern(/^[a-z_$][\w$]{0,63}$/i));

/** A function and its file, line and column, as `placesOf` writes them. */
const Place = Schema.String.check(
  Schema.isPattern(/^(?:\?|[\w.$<>/]{1,100}) [\w.-]{1,150}:\d{1,10}:\d{1,10}$/),
);

/** All that a browser may tell us of an error. */
export const BrowserFailure = Schema.Struct({
  kind: Kind,
  places: Schema.Array(Place).check(Schema.isMaxLength(MostFrames)),
});
export type BrowserFailure = typeof BrowserFailure.Type;

export const readBrowserFailure: (
  text: string,
) => Option.Option<BrowserFailure> = Schema.decodeUnknownOption(
  Schema.fromJsonString(BrowserFailure),
);

/** An error that was thrown elsewhere, for our own log to write down. */
export class ErrorInBrowser extends Error {
  constructor({ kind, places }: BrowserFailure) {
    super("");
    this.name = kind;
    this.stack = places
      .map((place) => {
        const cut = place.indexOf(" ");
        return `at ${place.slice(0, cut)} (${place.slice(cut + 1)})`;
      })
      .join("\n");
  }
}
