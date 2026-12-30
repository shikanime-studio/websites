import { BrowserWorkerRunner } from "@effect/platform-browser";
import { Effect, Layer } from "effect";
import { serverLayer } from "./server";

/** One worker compiles one effect, and is gone: it can't spoil the next. */
Effect.runFork(Layer.launch(serverLayer(BrowserWorkerRunner.layer)));
