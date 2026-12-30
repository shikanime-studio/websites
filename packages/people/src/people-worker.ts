import { BrowserWorkerRunner } from "@effect/platform-browser";
import { Layer } from "effect";
import * as LitertPartsReader from "./internal/model/litert-parts-reader";
import * as ModelStore from "./internal/model/model-store";
import * as PeopleServer from "./internal/worker/people-server";

/** Where the worker finds what it needs. */
export interface Options {
  /** At which address the app has a model, by its id. */
  readonly modelUrl: (id: string) => string;
}

/** Turns this worker into one that finds people, for as long as it is there. */
export const layer = (options: Options) =>
  PeopleServer.layer.pipe(
    Layer.provide(LitertPartsReader.layer),
    Layer.provide(ModelStore.layerBrowser(options)),
    Layer.provide(BrowserWorkerRunner.layer),
  );
