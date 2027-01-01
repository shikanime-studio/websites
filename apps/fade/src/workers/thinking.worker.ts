import { layer } from "@shikanime-studio/harness/worker";
import { Effect, Layer } from "effect";

// Asking a model at a provider, round by round, and reading what it streams.
Effect.runFork(Layer.launch(layer()));
