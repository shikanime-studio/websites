import * as Address from "@shikanime-studio/foundation/address";
import { Schema } from "effect";

/** What is open over a folder. Files and folders are told by their id. */
export const filesSearch = Schema.toStandardSchemaV1(
  Schema.Struct({
    /** The file to look at. */
    open: Address.orNothing(Address.text),
    /** What is looked for, in place of what the folder holds. */
    find: Address.orNothing(Address.text),
    /** What is about to be made. */
    new: Address.orNothing(Schema.Literal("folder")),
    /** What is about to get another name. */
    rename: Address.orNothing(Address.text),
    /** What is about to go to another folder. */
    move: Address.orNothing(Address.text),
  }),
);
