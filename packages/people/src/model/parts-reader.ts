import type { FindError } from "../errors";
import type { FaceLook } from "../find/faces";
import type { Look } from "../find/part-map";
import { Context } from "effect";

/** Tells the parts of a photo, and where the points of a face in it are. */
export class PartsReader extends Context.Service<
  PartsReader,
  {
    readonly look: (photo: ImageBitmap) => Look<FindError, never>;
    readonly lookAtFace: (photo: ImageBitmap) => FaceLook<FindError, never>;
  }
>()("@shikanime-studio/people/model/PartsReader") {}
