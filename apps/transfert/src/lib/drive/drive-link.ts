import type { FileEntry } from "@shikanime-studio/vfs";
import type { SendingRules } from "../transfer-store";
import type { DriveFiles, DriveStore } from "./drive-store";
import {
  NotFound,
  ReadErrors,
  StudioFull,
  Unavailable,
} from "@shikanime-studio/vfs";
import {
  DriveAccess,
  DriveApi,
  layerDriveNetwork,
} from "@shikanime-studio/vfs/drive";
import { eq } from "drizzle-orm";
import { Effect, Schema } from "effect";
import { HttpApiClient, HttpApiEndpoint, HttpApiGroup } from "effect/http-api";
import { transfers } from "../../schema";
import { removeTransfers } from "../remove-transfers";
import { fileId, reserveTransfer } from "../transfer-store";
import { MAX_UPLOAD_SIZE } from "../transfert";

/**
 * Links to files of the drive. A link has copies: what is changed or deleted
 * in the drive later stays as it was sent, and a link that expires takes
 * nothing out of the drive.
 */

export const MAX_LINK_FILES = 50;

/** More than a link can hold. The receiver gets them as one zip. */
export class LinkTooLarge extends Schema.TaggedError<LinkTooLarge>()(
  "LinkTooLarge",
  { limit: Schema.Finite },
  { httpApiStatus: 413 },
) {}

/** The live links of this person hold as much as they can. */
export class LinksFull extends Schema.TaggedError<LinksFull>()(
  "LinksFull",
  {},
  { httpApiStatus: 507 },
) {}
class LinkGroup extends HttpApiGroup.make("links", { topLevel: true })
  .add(
    HttpApiEndpoint.post("makeLink", "/links", {
      payload: Schema.Struct({
        files: Schema.Array(Schema.String).check(
          Schema.isMinLength(1),
          Schema.isMaxLength(MAX_LINK_FILES),
        ),
      }),
      success: Schema.Struct({ url: Schema.String }),
      error: [...ReadErrors, LinkTooLarge, LinksFull, StudioFull],
    }),
  )
  .middleware(DriveAccess)
  .prefix("/api/drive") {}

/** The drive as any app knows it, and what only Transfert adds to it. */
export class TransfertDriveApi extends DriveApi.add(LinkGroup) {}

const attempt = <A>(run: () => Promise<A>) =>
  Effect.tryPromise({
    try: run,
    catch: () => new Unavailable({ message: "The link was not made." }),
  });

/** Copies files of the drive behind a new link, or makes none at all. */
export const makeLink = Effect.fnUntraced(function* (
  store: DriveFiles & SendingRules,
  drive: DriveStore,
  userId: string,
  ids: readonly string[],
) {
  const files = yield* Effect.forEach(
    new Set(ids),
    (id): Effect.Effect<FileEntry, NotFound | Unavailable> =>
      Effect.flatMap(drive.stat(id), (entry) =>
        entry.kind === "file"
          ? Effect.succeed(entry)
          : Effect.fail(new NotFound({ id })),
      ),
    { concurrency: 4 },
  );
  const size = files.reduce((sum, file) => sum + file.size, 0);
  if (size > MAX_UPLOAD_SIZE) {
    return yield* new LinkTooLarge({ limit: MAX_UPLOAD_SIZE });
  }
  const { bucket } = store;
  if (yield* store.isTooFast(userId)) {
    return yield* new Unavailable({ message: "Too many links at once." });
  }
  const most = yield* store.mostFor(userId);
  const mostOfAll = yield* store.mostOfAll;
  const made = yield* attempt(() =>
    reserveTransfer(
      store,
      userId,
      files.map(({ name, size }) => ({ filename: name, size })),
      { most, mostOfAll },
    ),
  );
  if (made === "full") return yield* new LinksFull();
  if (made === "studioFull") return yield* new StudioFull();
  const { id: transfer } = made;

  yield* Effect.forEach(files, (file, position) =>
    Effect.flatMap(drive.open(file), (body) =>
      attempt(() => bucket.put(fileId(transfer, position), body)),
    ),
  ).pipe(
    Effect.onError(() =>
      Effect.ignore(
        attempt(() => removeTransfers(store, eq(transfers.id, transfer))),
        { log: true },
      ),
    ),
  );
  return { url: `/t/${transfer}` };
});

/** Asks for a link, from the page. */
export const askLink = (files: readonly string[]) =>
  HttpApiClient.make(TransfertDriveApi).pipe(
    Effect.flatMap((api) => api.makeLink({ payload: { files } })),
    Effect.provide(layerDriveNetwork),
  );
