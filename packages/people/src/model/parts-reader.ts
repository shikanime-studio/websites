import type { FindError } from "../errors";
import type { Look } from "../find/part-map";
import { Context } from "effect";

/** Tells the parts of a photo. */
export class PartsReader extends Context.Service<
  PartsReader,
  { readonly look: (photo: ImageBitmap) => Look<FindError, never> }
>()("@shikanime-studio/people/model/PartsReader") {}
