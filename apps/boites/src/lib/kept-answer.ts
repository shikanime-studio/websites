import type { Layer, Redacted } from "effect";
import type { Store } from "./store";
import { Denied } from "@shikanime-studio/vfs";
import { Effect, ErrorReporter } from "effect";
import { answerContent, refuse } from "./file-answer";
import { findKept } from "./keeps";
import { readKeptPass } from "./kept-passes";

export interface KeptOptions {
  readonly store: Store;
  readonly secret: Redacted.Redacted;
  readonly telemetry: Layer.Layer<never>;
}

export interface AskedKept {
  readonly pass: string;
  readonly revision: string;
}

/**
 * Lets the page that asks read it. The pass alone opens it, so no cookie of who
 * asks matters here. A page that was sent on from another site says "null".
 */
const readable = (request: Request) => (answer: Response) => {
  const { headers } = answer;
  headers.set("vary", "origin");
  const origin = request.headers.get("origin");
  if (origin !== null) {
    headers.set("access-control-allow-origin", origin);
    headers.set("access-control-allow-credentials", "true");
  }
  return answer;
};

/**
 * A revision that an app keeps, for whoever has a pass of that app. It is called
 * what `?name=` says, and otherwise is answered as someone's own file is.
 */
export const answerKept = (
  request: Request,
  { pass, revision }: AskedKept,
  { store, secret, telemetry }: KeptOptions,
): Promise<Response> =>
  Effect.gen(function* () {
    const opened = yield* readKeptPass(secret, pass);
    if (!opened) return yield* new Denied();
    const { box, size } = yield* findKept(store, { ...opened, revision });
    const name = new URL(request.url).searchParams.get("name") ?? revision;
    return yield* answerContent(store, box, request, {
      id: revision,
      ...{ revision, name, size },
    });
  }).pipe(
    Effect.catchTags({
      Denied: refuse(403),
      NotFound: refuse(404),
      Unavailable: refuse(503),
    }),
    Effect.map(readable(request)),
    Effect.tapCause(ErrorReporter.report),
    Effect.provide(telemetry),
    Effect.runPromise,
  );
