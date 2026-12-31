import { handOver } from "@shikanime-studio/foundation/handover";
import { siteOf } from "@shikanime-studio/sdk/site";
import { Effect, Schema } from "effect";

/**
 * A page of Fade that hands files over, for the tests. It is built by
 * `handing.ts`, and runs in the browser. What to hand over is behind the `#`.
 */

const Work = Schema.fromJsonString(
  Schema.Struct({
    title: Schema.String,
    message: Schema.String,
    names: Schema.Array(Schema.String),
  }),
);

const { title, message, names } = Schema.decodeUnknownSync(Work)(
  decodeURIComponent(window.location.hash.slice(1)),
);

Effect.runFork(
  handOver(
    {
      ...{ site: siteOf("transfert"), app: "fade", title, message },
      back: "/projects",
      files: names.map((name) => ({
        name,
        read: Effect.succeed(new Blob([name], { type: "text/plain" })),
      })),
    },
    () => {},
  ).pipe(
    Effect.tap(({ url }) => Effect.sync(() => window.location.assign(url))),
  ),
);
