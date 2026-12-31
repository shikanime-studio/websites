import type { AvifPicture } from "@shikanime-studio/encoders/avif";
import type { TooManyPixels } from "@shikanime-studio/encoders/errors";
import type { JxlPicture } from "@shikanime-studio/encoders/jxl";
import type { Effect as Effects } from "effect";
import { EncodeFailed } from "@shikanime-studio/encoders/errors";
import * as WorkerService from "@shikanime-studio/std/worker-service";
import { Context, Effect, Layer } from "effect";
import { EncoderRpcs } from "./contract";
import { encodingHere } from "./encoding-here";

type Encoding = Effects.Effect<
  Uint8Array<ArrayBuffer>,
  EncodeFailed | TooManyPixels
>;

/** Writes the formats that browsers can't. The pixels may be gone afterwards. */
export interface Encoders {
  readonly avif: (picture: AvifPicture) => Encoding;
  readonly jxl: (picture: JxlPicture) => Encoding;
}

/** Whoever says nothing else encodes right where it is. */
export const PictureEncoder = Context.Reference<Encoders>(
  "@shikanime-studio/images/encoder/PictureEncoder",
  { defaultValue: () => encodingHere },
);

const lost = ({ message }: WorkerService.ServiceLost) =>
  Effect.fail(new EncodeFailed({ message }));

/**
 * Encodes in a worker of its own. A large photo takes many seconds and up to
 * 2 GB, which go when it is done.
 */
export const pictureEncoderLayer = (options: WorkerService.Options) =>
  Layer.effect(
    PictureEncoder,
    Effect.map(
      WorkerService.connect(EncoderRpcs, options),
      (ask): Encoders => ({
        avif: (picture) =>
          Effect.catchTag(
            ask((encoder) => encoder.avif(picture)),
            "ServiceLost",
            lost,
          ),
        jxl: (picture) =>
          Effect.catchTag(
            ask((encoder) => encoder.jxl(picture)),
            "ServiceLost",
            lost,
          ),
      }),
    ),
  );
