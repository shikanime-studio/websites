import type { ImageSource } from "../codec/source";
import type {
  Delivered,
  DeliverOptions,
  DrawnLayer,
  Graph,
  LoadedPhoto,
  RenderEngine,
} from "../engine";
import type { Drawing, DrawWatermark, TakenLayer, Watermark } from "../output";
import type { DrawnExport, NamedSteps } from "./darkroom";
import { Effect } from "effect";
import { readExif } from "../codec/exif/exif-read";
import {
  canHaveOpacity,
  encodeDrawing,
  openWatermark,
  settleOptions,
} from "../output";

/** As the names of steps are, it is saved in English. */
const WatermarkName = "Watermark";

/** What draws it on a photo, where it is to be. */
const drawingWatermark = ({ shows, ...laying }: Watermark) =>
  Effect.map(
    openWatermark(shows),
    (draw): DrawWatermark =>
      (photo) =>
        draw(photo, laying),
  );

/** What lies over all steps, as the layer above theirs. */
const watermarkLayer = (picture: Drawing): TakenLayer => ({
  ...{ name: WatermarkName, opacity: 1 },
  draw: Effect.succeed({ picture, mask: null }),
});

/** A layer goes by its last step. */
const nameOf = ({ original, names }: NamedSteps, { upTo }: DrawnLayer) =>
  upTo === 0 ? original : (names[upTo - 1] ?? String(upTo));

/** A photo to make a file of, and the engine that it is on. */
interface Asked {
  readonly engine: RenderEngine;
  readonly photo: LoadedPhoto;
  readonly source: ImageSource;
  readonly graph: Graph;
  readonly options: DrawnExport;
}

/** The layers of a file: those of its steps, and the watermark over them. */
const layersFor = (
  { engine, photo, graph }: Asked,
  named: NamedSteps,
  how: DeliverOptions,
  { watermark }: Delivered,
): readonly TakenLayer[] => [
  ...engine.layers(photo, graph, how).map((layer) => ({
    name: nameOf(named, layer),
    opacity: layer.opacity,
    draw: engine.deliverLayer(photo, graph, layer, how),
  })),
  ...(watermark ? [watermarkLayer(watermark)] : []),
];

/** The file of a photo, with what its camera wrote about it. */
export const exportPhoto = Effect.fnUntraced(function* (asked: Asked) {
  const { engine, photo, source, graph, options } = asked;
  const { plugins, added, named, packet, details } = options;
  const tags = yield* readExif(source);
  const settled = settleOptions(options);
  const how = { longEdge: settled.longEdge, plugins, added };
  const watermark =
    options.watermark && (yield* drawingWatermark(options.watermark));
  const drawing = yield* engine.deliver(photo, graph, { ...how, watermark });
  const layers =
    settled.layers === "steps" && named
      ? layersFor(asked, named, how, drawing)
      : undefined;
  return yield* encodeDrawing(drawing, settled, {
    ...{ tags, layers, packet, details },
    hasOpacity: canHaveOpacity(source),
  });
});
