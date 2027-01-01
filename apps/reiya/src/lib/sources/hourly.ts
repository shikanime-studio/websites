import { Database } from "@shikanime-studio/platform";
import { Effect, Layer } from "effect";
import { FetchHttpClient } from "effect/http";
import { openDatabase } from "../../platform";
import { decided } from "../decided";
import { feedPolicy } from "../policy";
import { telemetry } from "../telemetry";
import { all } from "./all";
import { feed } from "./feed";

const database = Layer.sync(Database.Database, openDatabase);

/**
 * Reads a bit of every source. One that fails is written down in `source_run`,
 * and the others go on.
 */
export const feedAll = Effect.flatMap(decided(feedPolicy), (policy) =>
  Effect.forEach(
    all(policy),
    (source) =>
      feed(source, policy).pipe(
        Effect.catchCause((cause) =>
          Effect.logError("Could not read a source:", source.id, cause),
        ),
      ),
    { discard: true },
  ),
).pipe(
  Effect.provide(Layer.mergeAll(database, FetchHttpClient.layer, telemetry)),
);
