import { Database } from "@shikanime-studio/platform";
import { Clock, Effect, Layer } from "effect";
import { openDatabase } from "../../platform";
import { decided } from "../decided";
import { merchPolicy } from "../policy";
import { telemetry } from "../telemetry";
import { erasePicturesLeft } from "./pictures";

const database = Layer.sync(Database.Database, openDatabase);

/** Makes room every hour. What else is done then goes on when this fails. */
export const eraseLeft = Effect.gen(function* () {
  const { pictureWaits } = yield* decided(merchPolicy);
  const now = new Date(yield* Clock.currentTimeMillis);
  yield* erasePicturesLeft({ pictureWaits, now });
}).pipe(
  Effect.catchCause((cause) =>
    Effect.logError("Could not erase the pictures left:", cause),
  ),
  Effect.provide(Layer.mergeAll(database, telemetry)),
);
