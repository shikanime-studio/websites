import { BrowserWorkerRunner } from "@effect/platform-browser";
import { Effect, Layer } from "effect";
import { litertReaderLayer } from "../model/litert-reader";
import { serverLayer } from "./server";

/**
 * Turn this worker into one that finds people. The app's worker file is then a
 * single call, which says at which address the app has each model.
 */
export function servePeopleWorker(modelUrl: (id: string) => string): void {
  Effect.runFork(
    Layer.launch(
      serverLayer(litertReaderLayer(modelUrl), BrowserWorkerRunner.layer),
    ),
  );
}
