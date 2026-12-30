import type {
  HandingApp,
  Handover,
  Outcome,
} from "@shikanime-studio/transfert-sdk/handover";
import type { FileToSend, SendStep } from "../sending/files";
import { MAX_TITLE_LENGTH } from "@shikanime-studio/transfert-sdk/details";
import { handoverUrl } from "@shikanime-studio/transfert-sdk/handover";
import { Effect } from "effect";
import { TransfertAway } from "../sending/failures";
import { readFiles } from "../sending/files";
import { openTransfert } from "./open-page";

/**
 * How an app sends files with a link: it hands them over to Transfert, in this
 * browser, and the person goes there with everything in place. See
 * `packages/transfert-sdk/src/handover.ts`.
 */

export interface HandingOver extends Pick<Handover, "title" | "back"> {
  /** Where Transfert is. */
  readonly site: string;
  readonly app: HandingApp;
  readonly message?: string;
  readonly files: readonly FileToSend[];
}

/** On a slow phone, a hundred megabytes take a while to get to its disk. */
const patience = "2 minutes";

const away = (cause: unknown) => Effect.fail(new TransfertAway({ cause }));

/**
 * Reads files and leaves them with Transfert. Answers with the id by which the
 * app can ask for the link later, and the address where the person sends them.
 */
export const handOver = (
  { site, app, title, back, message = "", files }: HandingOver,
  report: (step: SendStep) => void,
) =>
  Effect.gen(function* () {
    // First, as nothing has to be made ready when it does not answer.
    const transfert = yield* openTransfert(site, app);
    const ready = yield* readFiles(files, new Map(), report);
    const id = crypto.randomUUID();
    yield* transfert
      .keep({
        ...{ id, message, back, title: title.slice(0, MAX_TITLE_LENGTH) },
        files: ready.map(({ name, blob }) => ({ name, content: blob })),
      })
      .pipe(
        Effect.timeout(patience),
        Effect.catchTags({ RpcClientError: away, TimeoutError: away }),
      );
    return { id, url: handoverUrl(site, id) };
  }).pipe(Effect.scoped);

/** What became of files that were handed over, where Transfert can say it. */
export const askOutcomes = (
  { site, app }: Pick<HandingOver, "site" | "app">,
  ids: readonly string[],
): Effect.Effect<ReadonlyMap<string, Outcome>, TransfertAway> =>
  Effect.gen(function* () {
    const transfert = yield* openTransfert(site, app);
    const outcomes = new Map<string, Outcome>();
    yield* Effect.forEach(ids, (id) =>
      transfert.became({ id }).pipe(
        Effect.map((outcome) => outcomes.set(id, outcome)),
        // It is asked again another time.
        Effect.catchTag("OutcomeUnknown", (error) =>
          Effect.logWarning("Transfert could not say what was sent:", error),
        ),
      ),
    ).pipe(
      Effect.timeout("30 seconds"),
      Effect.catchTags({ RpcClientError: away, TimeoutError: away }),
    );
    return outcomes;
  }).pipe(Effect.scoped);
