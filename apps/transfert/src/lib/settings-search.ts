import * as Address from "@shikanime-studio/foundation/address";
import { Schema } from "effect";

/** What the address of the settings can say. */
export const settingsSearch = Schema.toStandardSchemaV1(
  Schema.Struct({
    /** The section that is open. */
    section: Address.orNothing(Address.text),
    /** How connecting a Google Drive went, which leads back here. */
    google: Address.orNothing(Schema.Literal("refused")),
  }),
);
