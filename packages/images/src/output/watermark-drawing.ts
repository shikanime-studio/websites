import type { Scope } from "effect";
import type { Area } from "../engine/part";
import type { Size } from "../engine/passes/framing";
import type { Ink, Laying, Letters, Watermark } from "./watermark";
import { Effect } from "effect";
import { DrawFailed, messageOf } from "../errors";
import { placeWatermark } from "./watermark";

/**
 * A watermark as pixels. The page shows it over the photo and the worker puts
 * it in the file, both with this, so that they look the same.
 */

/** A watermark at the size that it has on a photo, and where it goes. */
export interface DrawnWatermark {
  readonly canvas: OffscreenCanvas;
  readonly area: Area;
}

/** Draws it for a photo of this size. */
export type DrawWatermark = (photo: Size) => DrawnWatermark;

/** The same, wherever it is to be. */
export type OpenedWatermark = (photo: Size, laying: Laying) => DrawnWatermark;

type Context = OffscreenCanvasRenderingContext2D;

/** What is drawn, before it is made as large as it is to be. */
interface Figure extends Size {
  readonly draw: (context: Context) => void;
}

const Fonts: Readonly<Record<Letters, string>> = {
  sans: 'system-ui, "Helvetica Neue", Arial, sans-serif',
  serif: 'Georgia, "Times New Roman", serif',
  mono: 'ui-monospace, Menlo, Consolas, "Courier New", monospace',
};

/** Seen on a photo that is as light or as dark as the letters. */
const Shades: Readonly<Record<Ink, string>> = {
  white: "rgb(0 0 0 / 0.5)",
  black: "rgb(255 255 255 / 0.5)",
};

/** The height of the letters that are measured. All else is a share of it. */
const Em = 100;
/** Room around the letters for their shade. */
const Room = 0.1 * Em;

const contextOf = ({ width, height }: Size): Context => {
  const context = new OffscreenCanvas(width, height).getContext("2d");
  if (!context) throw new Error("This browser cannot draw a watermark");
  return context;
};

function textFigure(text: string, letters: Letters, ink: Ink): Figure {
  const font = `600 ${Em}px ${Fonts[letters]}`;
  const measured = contextOf({ width: 1, height: 1 });
  measured.font = font;
  const box = measured.measureText(text);
  const { actualBoundingBoxAscent: up, actualBoundingBoxDescent: down } = box;
  const { actualBoundingBoxLeft: left, actualBoundingBoxRight: right } = box;
  return {
    width: Math.max(1, left + right) + 2 * Room,
    height: Math.max(1, up + down) + 2 * Room,
    draw(context) {
      context.font = font;
      context.fillStyle = ink;
      context.shadowColor = Shades[ink];
      // A shadow is not scaled with the rest.
      context.shadowBlur = Room * 0.6 * context.getTransform().a;
      context.fillText(text, Room + left, Room + up);
    },
  };
}

const pictureFigure = (bitmap: ImageBitmap): Figure => ({
  ...{ width: bitmap.width, height: bitmap.height },
  draw(context) {
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0);
  },
});

const failed = (cause: unknown) =>
  new DrawFailed({ message: messageOf(cause) });

const figureOf = Effect.fnUntraced(function* (shows: Watermark["shows"]) {
  if (shows._tag === "text") {
    const { text, letters, ink } = shows;
    return yield* Effect.try({
      try: () => textFigure(text, letters, ink),
      catch: failed,
    });
  }
  const bitmap = yield* Effect.acquireRelease(
    Effect.tryPromise({
      try: () => createImageBitmap(shows.picture),
      catch: failed,
    }),
    (it) => Effect.sync(() => it.close()),
  );
  return pictureFigure(bitmap);
});

/** Lets through what is behind, of all that was drawn alike. */
function fade(context: Context, { width, height }: Size, opacity: number) {
  context.resetTransform();
  context.globalCompositeOperation = "destination-in";
  context.shadowColor = "transparent";
  context.fillStyle = `rgb(0 0 0 / ${opacity})`;
  context.fillRect(0, 0, width, height);
}

/** What draws a watermark on photos of any size, until the scope closes. */
export const openWatermark = (
  shows: Watermark["shows"],
): Effect.Effect<OpenedWatermark, DrawFailed, Scope.Scope> =>
  Effect.map(figureOf(shows), (figure) => (photo, laying) => {
    const area = placeWatermark(figure, photo, laying);
    const context = contextOf(area);
    context.scale(area.width / figure.width, area.height / figure.height);
    figure.draw(context);
    fade(context, area, laying.opacity);
    return { canvas: context.canvas, area };
  });
