/** The models that finding people needs, and where they come from. */

export interface Model {
  readonly id: string;
  /** Who made it has it here. This version of it does not change. */
  readonly source: string;
  /** What the file has to be, to the byte. */
  readonly sha256: string;
}

/**
 * MediaPipe's "selfie multiclass" (Apache 2.0): of a picture of 256 pixels a
 * side, how much each pixel is backdrop, hair, bare body, face, clothes or
 * something that someone has with them.
 */
export const PartsModel: Model = {
  id: "people-parts-1",
  source:
    "https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/1/selfie_multiclass_256x256.tflite",
  sha256: "c6748b1253a99067ef71f7e26ca71096cd449baefa8f101900ea23016507e0e0",
};

export const Models: readonly Model[] = [PartsModel];
