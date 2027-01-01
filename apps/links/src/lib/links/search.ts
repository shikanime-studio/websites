/** What the address of the first page keeps, so that a refresh does too. */
import { orNothing, text } from "@shikanime-studio/foundation/address";
import { Schema } from "effect";

/** What `show` says while the QR code of the page is open. */
export const CodeWindowName = "code";

/** What `show` says while they choose a handle. */
export const HandleWindowName = "handle";

const HomeSearch = Schema.Struct({
  /** The window that is open: `new`, or the id of the link that is edited. */
  link: orNothing(text),
  /** What is open about the whole page: its QR code, or its handle. */
  show: orNothing(Schema.Literals([CodeWindowName, HandleWindowName])),
});

export const readHomeSearch = Schema.decodeUnknownSync(HomeSearch);

/** What `link` says for a link that is not there yet. */
export const NewLink = "new";
