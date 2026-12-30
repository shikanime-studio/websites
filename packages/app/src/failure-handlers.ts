import type { Layer } from "effect";
import { takeFailure } from "@shikanime-studio/telemetry/browser-failures";
import { Effect } from "effect";

/** What `/api/failures` of an app does: it logs what broke in its pages. */
export const failureHandlers = (telemetry: Layer.Layer<never>) => ({
  POST: ({ request }: { request: Request }) =>
    Effect.runPromise(Effect.provide(takeFailure(request), telemetry)),
});
