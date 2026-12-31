/** What the address of the first page keeps, so that a refresh does too. */
import { orNothing, text } from "@shikanime-studio/foundation/address";
import { AddedSchema } from "@shikanime-studio/links-sdk/adding";
import { Schema } from "effect";

/** What `show` says while the QR code of the page is open. */
export const CodeWindowName = "code";

const HomeSearch = Schema.Struct({
  /** The window that is open: `new`, or the id of the link that is edited. */
  link: orNothing(text),
  /** What of the page is shown larger: its QR code. */
  show: orNothing(Schema.Literal(CodeWindowName)),
  /** What another app brings here to add. */
  sortie: orNothing(AddedSchema.fields.sortie),
});

export const readHomeSearch = Schema.decodeUnknownSync(HomeSearch);

/** What `link` says for a link that is not there yet. */
export const NewLink = "new";
