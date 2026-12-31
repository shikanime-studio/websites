import { Effect, Layer } from "effect";
import { spotFinderLayer } from "../lib/retouch/spot-finder-server";

// Looking around every pixel of skin or clothes takes seconds.
Effect.runFork(Layer.launch(spotFinderLayer()));
