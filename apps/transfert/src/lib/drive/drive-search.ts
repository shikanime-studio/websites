import * as Address from "@shikanime-studio/foundation/address";
import { Schema } from "effect";

const overFolder = {
  /** The file to look at, by its id. */
  open: Address.orNothing(Address.text),
  /** What is about to be made. */
  new: Address.orNothing(Schema.Literal("folder")),
};

/** What is open over a folder of a project. */
export const folderSearch = Schema.toStandardSchemaV1(
  Schema.Struct(overFolder),
);

/** What is open over a folder of the drive. */
export const driveSearch = Schema.toStandardSchemaV1(
  Schema.Struct({
    ...overFolder,
    /** How connecting a Google Drive went, which leads back here. */
    google: Address.orNothing(Schema.Literal("refused")),
  }),
);
