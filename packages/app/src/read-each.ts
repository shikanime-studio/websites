import { Option, Schema } from "effect";

const decodeList = Schema.decodeUnknownOption(
  Schema.Union([
    Schema.Array(Schema.Unknown),
    // D1 may hand a JSON column back as the text it was stored as.
    Schema.fromJsonString(Schema.Array(Schema.Unknown)),
  ]),
);

/**
 * Reads a list that came from outside, as it is or as JSON. An item that is
 * not what `item` says is left out, so that one bad row does not hide the rest.
 * What is no list at all has no items.
 */
export const readEach = <S extends Schema.ConstraintDecoder<unknown>>(
  item: S,
): ((list: unknown) => S["Type"][]) => {
  const decode = Schema.decodeUnknownOption(item);
  return (list) =>
    Option.getOrElse(decodeList(list), () => []).flatMap((entry) =>
      Option.toArray(decode(entry)),
    );
};
