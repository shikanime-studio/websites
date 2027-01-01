import * as Address from "@shikanime-studio/foundation/address";
import { Schema } from "effect";

/** What the address of the settings can say. */
export const settingsSearch = Schema.toStandardSchemaV1(
  Schema.Struct({
    section: Address.orNothing(Address.text),
  }),
);
