import type { PeopleError } from "../../people-error";
import type { FaceLook } from "../find/faces";
import type { Look } from "../find/part-map";
import { Context } from "effect";

/** Tells the parts of a photo, and where the points of a face in it are. */
export class PartsReader extends Context.Service<
  PartsReader,
  {
    readonly look: (photo: ImageBitmap) => Look<PeopleError, never>;
    readonly lookAtFace: (photo: ImageBitmap) => FaceLook<PeopleError, never>;
  }
>()("@shikanime-studio/people/PartsReader") {}
