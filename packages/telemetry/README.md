# @shikanime-studio/telemetry

What a Worker says about itself and what its pages tell it, so that we can find
out what went wrong: its logs, its failures and its traces. They have the
fields of [OpenTelemetry](https://opentelemetry.io/docs/specs/semconv/), and
Cloudflare keeps them for up to seven days.

```ts
// src/lib/telemetry.ts of an app
import { Telemetry } from "@shikanime-studio/telemetry";
import { tracing } from "cloudflare:workers";

export const telemetry = Telemetry.layerWorker({
  service: "sorties",
  tracing,
});

// Beside the handlers, and it holds for all that they do.
answerRpc(group, Layer.merge(handlersLayer, telemetry), request);
```

After that, an app logs as Effect does: `Effect.logWarning("…", error)`.

| What                       | Where it goes                                                           |
| -------------------------- | ----------------------------------------------------------------------- |
| `Effect.log…`              | One object in the log, with `level`, `message` and `service.name`       |
| An error or a cause in it  | `exception.type`, `exception.message` with its causes, and the places in the code |
| `Effect.annotateLogs`      | A field of its own                                                      |
| A call that dies           | An error in the log, without a line of code for it                      |
| An error with a type       | `error.type` of the span only: it is an answer, not a fault             |
| Each call, and `withSpan`  | A span among those of Cloudflare, by the name of the call               |

A defect that is turned into an answer before the server sees it is reported with
`Effect.tapCause(ErrorReporter.report)`.

## What breaks in a browser

An app tells its own Worker of the errors on its pages:

```ts
// src/router.tsx
watchFailures(); // what nothing caught
createRouter({ defaultOnCatch: reportFailure }); // what a page was replaced for

// src/routes/api/failures.ts
createFileRoute("/api/failures")({
  server: { handlers: failureHandlers(telemetry) },
});
```

`./browser` has nothing of Effect in it, as every page loads it. It sends the
kind of the error and the places in the code, once for each and five times at
most for a page. **What the error says is never sent**: it can name a person or
a file. The Worker takes nothing that has another shape, only from its own
pages, and adds the name and version of the browser and its system. When this
changes, the privacy page in `packages/foundation/src/legal/texts` changes with
it.

## What never gets in

Emails, addresses of pages, tokens, ids, IP addresses, positions and what a
database was asked with are taken out of every text. Of an object only its
`_tag`, whole numbers and what is true or false are kept. A span keeps only the
name of the call, its method and its status.

**A name can't be told from any other word.** So never put the name of a person,
of a file or of a plan in a log.
