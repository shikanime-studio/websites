# @shikanime-studio/telemetry

What a Worker says about itself, so that we can find out what went wrong: its
logs, its failures and its traces. They have the fields of
[OpenTelemetry](https://opentelemetry.io/docs/specs/semconv/), and Cloudflare
keeps them for up to seven days.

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

## What never gets in

Emails, addresses of pages, tokens, ids, IP addresses, positions and what a
database was asked with are taken out of every text. Of an object only its
`_tag`, whole numbers and what is true or false are kept. A span keeps only the
name of the call, its method and its status.

**A name can't be told from any other word.** So never put the name of a person,
of a file or of a plan in a log.
