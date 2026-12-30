import * as Address from "@shikanime-studio/foundation/address";
import { Schema } from "effect";

/** What is open over the first page. Links are told by their id. */
export const homeSearch = Schema.toStandardSchemaV1(
  Schema.Struct({
    /** What is about to be made. */
    new: Address.orNothing(Schema.Literal("request")),
    /** The link whose name, message or end is about to change. */
    change: Address.orNothing(Address.text),
    /** The link that is about to be emailed. */
    email: Address.orNothing(Address.text),
  }),
);
