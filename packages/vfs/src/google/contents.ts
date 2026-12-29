import type { Full as FullError, NotFound as NotFoundError } from "../errors";
import { Effect, Schedule, Schema } from "effect";
import { Full, NotFound, Unavailable } from "../errors";
import {
  FolderType,
  GoogleProblem,
  GoogleSite,
  Root,
  TooFast,
} from "./contract";

/**
 * The bytes of files in someone's Google Drive, for a server that keeps the
 * names and the rules itself. Each contents is a file of its own there and is
 * never written again, so that a write is all or nothing.
 */

type Bytes = ReadableStream<Uint8Array<ArrayBuffer>>;

export interface GoogleContentsOptions {
  /** What Google gave for this person. It is asked for before each request. */
  readonly token: Effect.Effect<string, Unavailable>;
  /** Where Google is, for tests. */
  readonly url?: string;
  readonly fetch?: typeof globalThis.fetch;
}

export interface NewGoogleContents {
  /** From `newId`, so that sending it again makes no second file. */
  readonly id: string;
  readonly folder: string;
  readonly name: string;
  readonly size: number;
  readonly body: Bytes;
}

const AboutSchema = Schema.Struct({
  storageQuota: Schema.Struct({
    /** As text, and missing where there is no limit. */
    limit: Schema.optionalKey(Schema.FiniteFromString),
    usage: Schema.FiniteFromString,
  }),
});
const IdsSchema = Schema.Struct({ ids: Schema.NonEmptyArray(Schema.String) });
const MadeSchema = Schema.Struct({ id: Schema.String });
const StateSchema = Schema.Struct({ trashed: Schema.Boolean });

/** Google has a file of this id: an earlier try arrived. */
const Exists = 409;

const unavailable = (cause: unknown) =>
  new Unavailable({ message: String(cause) });

/** Again after 0.3 and 0.6 seconds: someone waits for the answer. */
const patiently = <A, E extends { readonly _tag: string }>(
  request: Effect.Effect<A, E>,
) =>
  Effect.retry(request, {
    schedule: Schedule.exponential("300 millis"),
    times: 2,
    while: ({ _tag }) => _tag === "Unavailable",
  });

const problemOf = Schema.decodeUnknownEffect(GoogleProblem);

/** Who asks is not who gave the permission, so its loss is no `Denied`. */
const refusal = Effect.fnUntraced(function* (answer: Response, id: string) {
  const { status } = answer;
  if (status === 404) return new NotFound({ id });
  const reasons = yield* Effect.tryPromise(() => answer.json()).pipe(
    Effect.flatMap(problemOf),
    Effect.map(({ error }) => error.errors?.map(({ reason }) => reason) ?? []),
    Effect.orElseSucceed((): readonly string[] => []),
  );
  const isFull = status === 403 && reasons.includes("storageQuotaExceeded");
  return isFull && !reasons.some((reason) => TooFast.test(reason))
    ? new Full()
    : unavailable(`Google Drive answered ${status} ${reasons.join()}`);
});

export function makeGoogleContents({
  token,
  url = GoogleSite,
  fetch = globalThis.fetch,
}: GoogleContentsOptions) {
  const files = `${url}/drive/v3/files`;
  const fileUrl = (id: string) => `${files}/${encodeURIComponent(id)}`;

  const send = (address: string, init: RequestInit) =>
    Effect.tryPromise({
      try: (signal) => fetch(address, { ...init, signal }),
      catch: unavailable,
    });
  /** `id` is what is not there when Google finds nothing. */
  const askToWrite = Effect.fnUntraced(function* (
    address: string,
    id: string,
    init: RequestInit = {},
  ) {
    const headers = new Headers(init.headers);
    headers.set("authorization", `Bearer ${yield* token}`);
    if (typeof init.body === "string") {
      headers.set("content-type", "application/json");
    }
    const answer = yield* send(address, { ...init, headers });
    if (answer.ok) return answer;
    return yield* Effect.flatMap(refusal(answer, id), Effect.fail);
  });
  const ask = (address: string, id: string, init?: RequestInit) =>
    askToWrite(address, id, init).pipe(
      Effect.catchTag("Full", (full) => Effect.fail(unavailable(full))),
    );
  const read =
    <A>(schema: Schema.ConstraintDecoder<A>) =>
    (answer: Response) =>
      Effect.tryPromise(() => answer.json()).pipe(
        Effect.flatMap(Schema.decodeUnknownEffect(schema)),
        Effect.mapError(unavailable),
      );
  /** For what is not about one file. */
  const askAll = (path: string) =>
    ask(`${url}/drive/v3/${path}`, Root).pipe(
      Effect.catchTag("NotFound", (gone) => Effect.fail(unavailable(gone))),
    );

  const isThere = (id: string): Effect.Effect<boolean, Unavailable> =>
    patiently(
      Effect.flatMap(
        ask(`${fileUrl(id)}?fields=trashed`, id),
        read(StateSchema),
      ),
    ).pipe(
      Effect.map(({ trashed }) => !trashed),
      Effect.catchTag("NotFound", () => Effect.succeed(false)),
    );

  return {
    /** What is used of the whole drive, and all it holds, or null without limit. */
    room: patiently(
      Effect.flatMap(askAll("about?fields=storageQuota"), read(AboutSchema)),
    ).pipe(
      Effect.map(({ storageQuota: { usage, limit = null } }) => ({
        used: usage,
        limit,
      })),
    ),

    newId: patiently(
      Effect.flatMap(askAll("files/generateIds?count=1"), read(IdsSchema)),
    ).pipe(Effect.map(({ ids }) => ids[0])),

    isThere,

    makeFolder: (
      folder: string,
      name: string,
    ): Effect.Effect<string, FullError | NotFoundError | Unavailable> =>
      askToWrite(`${files}?fields=id`, folder, {
        method: "POST",
        body: JSON.stringify({ name, parents: [folder], mimeType: FolderType }),
      }).pipe(
        Effect.flatMap(read(MadeSchema)),
        Effect.map(({ id }) => id),
      ),

    /** `NotFound` is for the folder. */
    put: Effect.fnUntraced(function* ({
      id,
      folder,
      name,
      size,
      body,
    }: NewGoogleContents) {
      const begun = yield* send(
        `${url}/upload/drive/v3/files?uploadType=resumable&fields=id`,
        {
          method: "POST",
          headers: {
            authorization: `Bearer ${yield* token}`,
            "content-type": "application/json",
            "x-upload-content-length": String(size),
          },
          body: JSON.stringify({ id, name, parents: [folder] }),
        },
      );
      if (begun.status === Exists) return;
      const session = begun.headers.get("location");
      if (!begun.ok) {
        return yield* Effect.flatMap(refusal(begun, folder), Effect.fail);
      }
      if (session === null) return yield* unavailable("No place to upload");
      const range = size === 0 ? "*" : `0-${size - 1}`;
      // Straight through, as a server has no room for a whole file.
      const init: RequestInit & { duplex: "half" } = {
        method: "PUT",
        headers: { "content-range": `bytes ${range}/${size}` },
        body: size === 0 ? null : body,
        duplex: "half",
      };
      const answer = yield* send(session, init);
      if (answer.ok || answer.status === Exists) return;
      const error = yield* refusal(answer, folder);
      return yield* error._tag === "NotFound"
        ? unavailable("Google Drive forgot the upload")
        : error;
    }),

    /** What its owner put in the bin of Google is gone here too. */
    read: Effect.fnUntraced(function* (
      id: string,
      { offset, length }: { readonly offset: number; readonly length: number },
    ) {
      const range = `bytes=${offset}-${offset + length - 1}`;
      const [isKept, answer] = yield* Effect.all(
        [
          isThere(id),
          patiently(
            ask(`${fileUrl(id)}?alt=media`, id, { headers: { range } }),
          ),
        ],
        { concurrency: "unbounded" },
      );
      if (!isKept || !answer.body) {
        yield* Effect.ignore(
          Effect.tryPromise(async () => answer.body?.cancel()),
        );
        return yield* new NotFound({ id });
      }
      return answer.body;
    }),

    /** Into the bin, where Google keeps it for 30 days. */
    discard: (id: string): Effect.Effect<void, Unavailable> =>
      patiently(
        ask(`${fileUrl(id)}?fields=id`, id, {
          method: "PATCH",
          body: JSON.stringify({ trashed: true }),
        }),
      ).pipe(
        Effect.asVoid,
        Effect.catchTag("NotFound", () => Effect.void),
      ),
  };
}

export type GoogleContents = ReturnType<typeof makeGoogleContents>;
