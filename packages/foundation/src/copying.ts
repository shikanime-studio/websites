import * as Clipboard from "@effect/platform-browser/Clipboard";
import { Data, Effect, Stream } from "effect";

/** How the last copy went, for as long as the page should say so. */
export type Copying = Data.TaggedEnum<{
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Rest: {};
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Copied: {};
  // eslint-disable-next-line ts/no-empty-object-type -- Data.taggedEnum requires {} members
  Refused: {};
}>;
// eslint-disable-next-line ts/no-redeclare -- Data.taggedEnum pattern: value mirrors the type
export const Copying = Data.taggedEnum<Copying>();

const SaidFor = "2 seconds";

const copied = (text: string) =>
  Clipboard.Clipboard.use((clipboard) => clipboard.writeString(text)).pipe(
    Effect.as<Copying>(Copying.Copied()),
    Effect.catchTag("ClipboardError", (error) =>
      Effect.as(Effect.logWarning("Not copied", error), Copying.Refused()),
    ),
  );

const quietAgain = Effect.as(Effect.sleep(SaidFor), Copying.Rest());

/** Copies a text: how that went, and then that it needs no more words. */
export const copying = (
  text: string,
): Stream.Stream<Copying, never, Clipboard.Clipboard> =>
  Stream.concat(Stream.fromEffect(copied(text)), Stream.fromEffect(quietAgain));
