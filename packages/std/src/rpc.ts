import { Schema, SchemaTransformation } from "effect";
import { Rpc } from "effect/rpc";

/** What the other side hears of a mistake of ours. The rest is in the log. */
export const hiddenDefect = "Something went wrong on the server";

/**
 * A defect says what nobody planned for, in the words of whatever broke: those
 * of a database hold the question it was asked, and what was in it.
 */
const HiddenDefect = Schema.String.pipe(
  Schema.decodeTo(
    Schema.Unknown,
    SchemaTransformation.transform({
      decode: (words): unknown => new Error(words),
      encode: () => hiddenDefect,
    }),
  ),
);

interface Quiet extends Rpc.Custom {
  readonly out: Rpc.Custom.Out<this["success"], this["error"]>;
}

/** `Rpc.make`, for a call that keeps its defects on the server. */
export const make = Rpc.custom<Quiet>((schemas) => ({
  ...schemas,
  defect: HiddenDefect,
}));
