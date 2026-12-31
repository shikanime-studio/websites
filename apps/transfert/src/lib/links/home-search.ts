import * as Address from "@shikanime-studio/foundation/address";
import { HandoverId } from "@shikanime-studio/transfert-sdk/handover";
import { Schema } from "effect";

/**
 * What the first page is about, and what is open over it. Links are told by
 * their id.
 */
export const homeSearch = Schema.toStandardSchemaV1(
  Schema.Struct({
    /** What another app of the studio left on this device to be sent. */
    handover: Address.orNothing(HandoverId),
    /** What is about to be made. */
    new: Address.orNothing(Schema.Literal("request")),
    /** The link whose name, message or end is about to change. */
    change: Address.orNothing(Address.text),
    /** The link that is about to be emailed. */
    email: Address.orNothing(Address.text),
    /** The folder of Boites that is open to pick from, by the ids on the way. */
    boites: Address.orNothing(Address.text),
  }),
);
