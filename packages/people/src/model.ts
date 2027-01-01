import type { Option } from "effect";
import { Array } from "effect";

/** A model that finding people needs, and where it comes from. */
export interface Model {
  readonly id: string;
  /** Who made it has it here. This version of it does not change. */
  readonly source: string;
  /** What the file has to be, to the byte. */
  readonly sha256: string;
  /** Where the model is in the file, if that has more in it. */
  readonly within?: { readonly start: number; readonly length: number };
}

/**
 * MediaPipe's "selfie multiclass" (Apache 2.0): of a picture of 256 pixels a
 * side, how much each pixel is backdrop, hair, bare body, face, clothes or
 * something that someone has with them.
 */
export const parts: Model = {
  id: "people-parts-1",
  source:
    "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/1/selfie_multiclass_256x256.tflite",
  sha256: "c6748b1253a99067ef71f7e26ca71096cd449baefa8f101900ea23016507e0e0",
};

/**
 * MediaPipe's face landmarks (Apache 2.0): where 478 points of a face are, in a
 * picture of it of 256 pixels a side. It comes in an archive, uncompressed.
 */
export const facePoints: Model = {
  id: "face-points-1",
  source:
    "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
  sha256: "64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff",
  within: { start: 229_860, length: 2_553_590 },
};

/**
 * MediaPipe's pose landmarks (Apache 2.0): where the joints of a body are, in a
 * picture of it of 256 pixels a side. It comes in an archive, uncompressed.
 */
export const bodyPoints: Model = {
  id: "body-points-1",
  source:
    "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task",
  sha256: "5134a3aad27a58b93da0088d431f366da362b44e3ccfbe3462b3827a839011b1",
  within: { start: 2_959_160, length: 6_438_874 },
};

/**
 * MediaPipe's hand landmarks (Apache 2.0). It comes in an archive, uncompressed,
 * with a model of its own that finds where there are hands.
 */
export const hands: Model = {
  id: "hands-1",
  source:
    "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
  sha256: "fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1",
};
/** Where palms are, in a picture of 192 pixels a side. */
export const palms: Model = {
  ...hands,
  within: { start: 52, length: 2_339_878 },
};
/** Where 21 points of a hand are, in a picture of it of 224 pixels a side. */
export const handPoints: Model = {
  ...hands,
  within: { start: 2_339_992, length: 5_478_949 },
};

/** Every file that there is. */
export const all: readonly Model[] = [parts, facePoints, bodyPoints, hands];

/** The model with an id, if it is one of them. */
export const find = (id: string): Option.Option<Model> =>
  Array.findFirst(all, (model) => model.id === id);
