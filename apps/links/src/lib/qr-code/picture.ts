import type { QrCode } from "./qr-code";
import { Effect, Schema } from "effect";
import { Margin, pathOf } from "./qr-code";

/** The browser could not make a picture. */
export class NoPicture extends Schema.TaggedError<NoPicture>()("NoPicture", {
  cause: Schema.Defect(),
}) {}

/** The code as a picture, sharp enough for a poster. */
export const pictureOf = (
  code: QrCode,
  { square }: { /** How many pixels wide a square is. */ square: number },
): Effect.Effect<Blob, NoPicture> =>
  Effect.tryPromise({
    try: async () => {
      const size = (code.size + 2 * Margin) * square;
      const canvas = new OffscreenCanvas(size, size);
      const context = canvas.getContext("2d");
      if (context === null) throw new Error("There is no canvas to draw on");
      context.fillStyle = "white";
      context.fillRect(0, 0, size, size);
      context.scale(square, square);
      context.translate(Margin, Margin);
      context.fillStyle = "black";
      context.fill(new Path2D(pathOf(code)));
      return canvas.convertToBlob({ type: "image/png" });
    },
    catch: (cause) => new NoPicture({ cause }),
  });
