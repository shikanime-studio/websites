import * as PeopleWorker from "@shikanime-studio/people/worker";
import { Effect, Layer } from "effect";

// Finding people takes seconds: photos are drawn in a worker of their own.
const worker = PeopleWorker.layer({ modelUrl: (id) => `/api/models/${id}` });
Effect.runFork(Layer.launch(worker));
