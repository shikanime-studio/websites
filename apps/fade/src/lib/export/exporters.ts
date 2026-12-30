import type { ExportFormat } from "@shikanime-studio/images";
import type { OpenList } from "@shikanime-studio/plugins";
import type { Feature } from "../compatibility/features";
import { ExportFormatSchema } from "@shikanime-studio/images";
import { Plugin } from "@shikanime-studio/plugins";
import { Context, Effect } from "effect";

/** A kind of file that photos can be exported as. */
export interface Exporter {
  readonly id: ExportFormat;
  /** The same in every language. */
  readonly name: string;
  readonly extension: string;
  /** Where it is among the others. The first is what Fade falls back to. */
  readonly order: number;
  /** Fade always has one that every browser can write. */
  readonly isAlwaysOn: boolean;
  /** What a browser has to be able to do for it. */
  readonly needs?: Feature;
}

/** By their formats, so that none that the engine writes is forgotten. */
const exporters: Readonly<Record<ExportFormat, Omit<Exporter, "id">>> = {
  "image/jpeg": { name: "JPEG", extension: "jpg", order: 10, isAlwaysOn: true },
  "image/jxl": {
    ...{ name: "JPEG XL", extension: "jxl", order: 20, isAlwaysOn: false },
  },
  "image/avif": {
    ...{ name: "AVIF", extension: "avif", order: 30, isAlwaysOn: false },
  },
  "image/tiff": {
    ...{ name: "TIFF", extension: "tif", order: 40, isAlwaysOn: false },
  },
  "image/png": { name: "PNG", extension: "png", order: 50, isAlwaysOn: false },
  "image/webp": {
    ...{ name: "WebP", extension: "webp", order: 60, isAlwaysOn: false },
    needs: "webp",
  },
};

/** Those that Fade comes with. */
export const ownExporters: readonly Exporter[] =
  ExportFormatSchema.literals.map((id) => ({ id, ...exporters[id] }));

export const exporterOf = (id: ExportFormat): Exporter => ({
  ...{ id, ...exporters[id] },
});

export const compareExporters = (a: Exporter, b: Exporter): number =>
  a.order - b.order;

/** What plugins add exporters to. */
export class ExporterList extends Context.Service<
  ExporterList,
  OpenList.OpenList<Exporter>
>()("fade/ExporterList") {}

export const exporterPlugin = (exporter: Exporter): Plugin.Plugin =>
  Plugin.make({
    id: `fade.exporter.${exporter.id}`,
    needs: [ExporterList],
    start: Effect.gen(function* () {
      const list = yield* ExporterList;
      yield* list.add(exporter);
    }),
  });

/** What the settings call it, next to the rendering modules. */
export const exporterSwitch = ({ id }: Exporter): string => `exporter.${id}`;

/** What to export as, when someone once chose one that may be off by now. */
export const formatAmong = (
  on: readonly Exporter[],
  wanted: ExportFormat,
): ExportFormat =>
  on.some(({ id }) => id === wanted) ? wanted : (on[0]?.id ?? wanted);
