import type {
  HandingApp,
  Handover,
  NotKept,
  Outcome,
} from "@shikanime-studio/transfert-sdk/handover";
import type { PagePolicy } from "../policy";
import { siteOf } from "@shikanime-studio/sdk/site";
import {
  HandingAppSchema,
  HandoverSchema,
  OutcomeUnknown,
} from "@shikanime-studio/transfert-sdk/handover";
import { TransferId } from "@shikanime-studio/transfert-sdk/transfer";
import { Clock, Duration, Effect, Option, Schema, Struct } from "effect";
import { client } from "../../rpc/client";
import { PAGE_POLICY } from "../config";
import { deviceStore } from "../device-store";
import { areFilesKept } from "../waiting/kept-files";

/**
 * What another app of the studio left on this device for someone to send. See
 * `packages/transfert-sdk/src/handover.ts`.
 */

const KeptSchema = Schema.Struct({
  ...Struct.omit(HandoverSchema.fields, ["id", "files"]),
  app: HandingAppSchema,
  /** None once they are sent. */
  files: Schema.Array(
    Schema.Struct({ name: Schema.String, content: Schema.instanceOf(Blob) }),
  ),
  keptAt: Schema.Finite,
  /** The transfer that they went with, or are about to. */
  sentAs: Schema.NullOr(TransferId),
});
type Kept = typeof KeptSchema.Type;
const readKept = Schema.decodeUnknownOption(KeptSchema);

const inStore = deviceStore("transfert-handover", "handovers");

/** Whether nobody will ask for it any more. */
export const isOver = (
  { keptAt, sentAs }: Pick<Kept, "keptAt" | "sentAs">,
  now: number,
  { handedFor, outcomeFor }: Pick<PagePolicy, "handedFor" | "outcomeFor">,
): boolean =>
  now - keptAt > Duration.toMillis(sentAs === null ? handedFor : outcomeFor);

/** Makes room again: what nobody sent in time goes from the device. */
export const eraseOld = Effect.fnUntraced(function* () {
  const now = yield* Clock.currentTimeMillis;
  yield* inStore("readwrite", (store) => {
    const request = store.openCursor();
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) return;
      const old = Option.getOrNull(readKept(cursor.value));
      if (!old || isOver(old, now, PAGE_POLICY)) cursor.delete();
      cursor.continue();
    };
  });
});

export const keepHandover = Effect.fnUntraced(function* (
  app: HandingApp,
  { id, ...said }: Handover,
) {
  yield* eraseOld();
  const keptAt = yield* Clock.currentTimeMillis;
  const kept: Kept = { ...said, app, keptAt, sentAs: null };
  yield* inStore("readwrite", (store) => store.put(kept, id));
});

const find = Effect.fnUntraced(function* (id: string) {
  const now = yield* Clock.currentTimeMillis;
  const found = yield* inStore<unknown>("readonly", (store, found) => {
    const request = store.get(id);
    request.onsuccess = () => found(request.result);
  });
  return Option.filter(
    readKept(found),
    (kept) => !isOver(kept, now, PAGE_POLICY),
  );
});

const change = (id: string, update: Partial<Kept>) =>
  Effect.ignore(
    inStore("readwrite", (store) => {
      const request = store.get(id);
      request.onsuccess = () => {
        const kept = Option.getOrNull(readKept(request.result));
        if (kept) store.put({ ...kept, ...update }, id);
      };
    }),
    { log: true },
  );

/** Notes the transfer that the files go with, or null when they did not go. */
export const noteSentAs = (id: string, sentAs: string | null) =>
  change(id, { sentAs });

/** They are at Transfert, or in what waits: this copy has done its work. */
export const dropContents = (id: string) => change(id, { files: [] });

/** For who signs out: nothing that was handed over stays on the device. */
export const eraseHandovers: Effect.Effect<void> = Effect.ignore(
  inStore("readwrite", (store) => store.clear()),
  { log: true },
);

/** Something that waits to be sent, as the page shows it. */
export interface Handed {
  readonly id: string;
  readonly app: HandingApp;
  readonly title: string;
  readonly message: string;
  /** None when they are sent already. */
  readonly files: readonly File[];
  /** The address that leads back to where they were in the app. */
  readonly back: string;
}

/** What was handed over under an id, or null when it is not here any more. */
export const openHandover = (
  id: string,
): Effect.Effect<Handed | null, NotKept> =>
  Effect.map(
    find(id),
    Option.match({
      onNone: () => null,
      onSome: ({ app, title, message, files, back, sentAs }): Handed => ({
        ...{ id, app, title, message, back: `${siteOf(app)}${back}` },
        files:
          sentAs === null
            ? files.map(
                ({ name, content }) =>
                  new File([content], name, { type: content.type }),
              )
            : [],
      }),
    }),
  );

const Open: Outcome = { _tag: "Open" };
const Gone: Outcome = { _tag: "Gone" };

/** What became of it, for the app that it came from. */
export const outcomeOf = (id: string): Effect.Effect<Outcome, OutcomeUnknown> =>
  Effect.gen(function* (): Effect.fn.Return<
    Outcome,
    Effect.Error<typeof client.listMyTransfers> | NotKept
  > {
    const kept = Option.getOrNull(yield* find(id));
    if (!kept) return Gone;
    const { sentAs } = kept;
    if (sentAs === null || (yield* areFilesKept(sentAs))) return Open;
    const rows = yield* client.listMyTransfers;
    const row = rows.find(({ id }) => id === sentAs);
    if (!row) return Gone;
    const expiresAt = new Date(row.expiresAt).getTime();
    return { _tag: "Sent", id: sentAs, count: row.fileCount, expiresAt };
  }).pipe(Effect.mapError((cause) => new OutcomeUnknown({ cause })));
