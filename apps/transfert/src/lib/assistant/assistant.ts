import type { AnswersOf } from "@shikanime-studio/mcp/answers";
import type { AtomRegistry } from "effect/reactivity/AtomRegistry";
import {
  failedIn,
  readNow,
} from "@shikanime-studio/foundation/assistant/reading";
import { answering, cannot } from "@shikanime-studio/mcp/answers";
import { tools } from "@shikanime-studio/mcp/transfert";
import { Effect } from "effect";
import { client } from "../../rpc/client";
import { SITE } from "../config";
import { transfersAtom } from "../transfers-atoms";

/** What Transfert answers an assistant, as the user who is signed in. */

const failed = failedIn(
  "Transfert",
  new Map([["LinkGone", "This link does not work any more."]]),
);

const transfersOf = (registry: AtomRegistry) =>
  readNow(registry, transfersAtom).pipe(Effect.mapError(failed));

export const answersFor = (
  registry: AtomRegistry,
): AnswersOf<typeof tools> => ({
  list_transfers: () =>
    transfersOf(registry).pipe(
      Effect.map((all) => ({
        value: {
          transfers: all.map((row) => ({
            id: row.id,
            title: row.title,
            message: row.message,
            firstFile: row.filename,
            files: row.fileCount,
            bytes: row.size,
            downloads: row.downloads,
            ends: row.expiresAt,
            hasPassword: row.access === "password",
            sentWith: row.sentWith ?? "Transfert",
            // How many, as who they are was not asked.
            emailedTo: row.recipients.length,
            page: `${SITE}/t/${row.id}`,
          })),
        },
      })),
    ),

  change_transfer: Effect.fnUntraced(function* ({ transfer, ...change }) {
    const all = yield* transfersOf(registry);
    if (!all.some(({ id }) => id === transfer)) {
      return yield* cannot(
        `There is no link ${transfer}. Use an id from list_transfers.`,
      );
    }
    yield* client
      .changeTransfer(transfer, change)
      .pipe(Effect.mapError(failed));
    registry.refresh(transfersAtom);
    return { value: { transfer, ...change } };
  }),
});

export const answerAssistant = (registry: AtomRegistry) =>
  answering("Transfert", tools, answersFor(registry));
