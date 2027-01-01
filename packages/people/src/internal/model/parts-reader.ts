import type { PeopleError } from "../../people-error";
import type { BodyLook } from "../find/bodies";
import type { FaceLook } from "../find/faces";
import type { HandLook, PalmLook } from "../find/hands";
import type { Look } from "../find/part-map";
import { Context } from "effect";

/** Tells the parts of a photo, and where the points of faces, bodies and hands are. */
export class PartsReader extends Context.Service<
  PartsReader,
  {
    readonly look: (photo: ImageBitmap) => Look<PeopleError, never>;
    readonly lookAtFace: (photo: ImageBitmap) => FaceLook<PeopleError, never>;
    readonly lookAtBody: (photo: ImageBitmap) => BodyLook<PeopleError, never>;
    readonly lookForPalms: (photo: ImageBitmap) => PalmLook<PeopleError, never>;
    readonly lookAtHand: (photo: ImageBitmap) => HandLook<PeopleError, never>;
  }
>()("@shikanime-studio/people/PartsReader") {}
