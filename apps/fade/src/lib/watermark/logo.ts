import { fitSize } from "@shikanime-studio/images";
import { Effect, Schema } from "effect";
import { PAGE_POLICY } from "../config";

export class LogoUnreadable extends Schema.TaggedError<LogoUnreadable>()(
  "LogoUnreadable",
  { cause: Schema.Defect() },
) {}

const attempt = <A>(run: () => A | Promise<A>) =>
  Effect.tryPromise({
    try: async () => run(),
    catch: (cause) => new LogoUnreadable({ cause }),
  });

/** A drawing has no pixels of its own, so it gets as many as are kept. */
const sizeOf = (
  { naturalWidth, naturalHeight }: HTMLImageElement,
  type: string,
) => {
  const longest = Math.max(naturalWidth, naturalHeight);
  const scale = type === "image/svg+xml" ? PAGE_POLICY.edge.logo / longest : 1;
  return fitSize(
    naturalWidth * scale,
    naturalHeight * scale,
    PAGE_POLICY.edge.logo,
  );
};

/**
 * A picture as a PNG, which keeps what one sees through. Only a page can read
 * drawings (SVG), so the engine gets this.
 */
export const readLogo = Effect.fnUntraced(function* (file: Blob) {
  const url = yield* Effect.acquireRelease(
    Effect.sync(() => URL.createObjectURL(file)),
    (it) => Effect.sync(() => URL.revokeObjectURL(it)),
  );
  return yield* attempt(async () => {
    const image = new Image();
    image.src = url;
    await image.decode();
    const { width, height } = sizeOf(image, file.type);
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser cannot draw a picture");
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, width, height);
    return canvas.convertToBlob({ type: "image/png" });
  });
}, Effect.scoped);
