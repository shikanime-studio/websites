import { Effect, Layer } from "effect";
import { shootJudgeLayer } from "../lib/shoot/shoot-judge-server";

// Reading every pixel of a photo, and comparing photos with each other.
Effect.runFork(Layer.launch(shootJudgeLayer()));
