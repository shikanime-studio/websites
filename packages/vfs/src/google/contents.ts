import type { Full as FullError, NotFound as NotFoundError } from "../errors";
import type { Again } from "../usual";
import { Effect, Schedule, Schema } from "effect";
import { Full, NotFound, Unavailable } from "../errors";
import { usualAgainSoon } from "../usual";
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
type PartBytes = Uint8Array<ArrayBuffer>;
const Nothing: PartBytes = new Uint8Array();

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
/** It has some of an upload, and says how much. */
const GoOn = 308;
/** Of a range such as `bytes=0-42`. */
const LastByte = /-(\d+)$/;
/** How often the rest of a part is sent, when only some of it arrived. */
const Tries = 3;

const unavailable = (cause: unknown) =>
  new Unavailable({ message: String(cause) });

/** For what does no harm when it is done twice. */
const patiently = <A, E extends { readonly _tag: string }>(
  request: Effect.Effect<A, E>,
  { pause, times }: Again = usualAgainSoon,
) =>
  Effect.retry(request, {
    schedule: Schedule.exponential(pause),
    times,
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

/** The ways to ask Google, with a token that is asked for before each request. */
function callsWith({
  token,
  fetch = globalThis.fetch,
}: Pick<GoogleContentsOptions, "token" | "fetch">) {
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
  return { send, ask, askToWrite };
}
type Calls = ReturnType<typeof callsWith>;

const read =
  <A>(schema: Schema.ConstraintDecoder<A>) =>
  (answer: Response) =>
    Effect.tryPromise(() => answer.json()).pipe(
      Effect.flatMap(Schema.decodeUnknownEffect(schema)),
      Effect.mapError(unavailable),
    );

/** What is gone is the upload, and not what it was for. */
const lostUpload = (answer: Response, id: string) =>
  Effect.map(refusal(answer, id), (error) =>
    error._tag === "NotFound"
      ? unavailable("Google Drive forgot the upload")
      : error,
  );

/** Gets ready for uploads, and gives them up. */
function uploadsTo(
  url: string,
  token: GoogleContentsOptions["token"],
  { send }: Calls,
) {
  /**
   * Gets ready for a file. Answers the address for its bytes, which is a secret
   * of its own, or null when the file is there. `NotFound` is for the folder.
   */
  const begin = Effect.fnUntraced(function* ({
    id,
    folder,
    name,
    size,
  }: Omit<NewGoogleContents, "body">) {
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
    if (begun.status === Exists) return null;
    if (!begun.ok) {
      return yield* Effect.flatMap(refusal(begun, folder), Effect.fail);
    }
    const session = begun.headers.get("location");
    return session ?? (yield* unavailable("No place to upload"));
  });

  return {
    begin,

    /** Ends an upload that is not whole. What is whole already stays. */
    forget: (session: string): Effect.Effect<void> =>
      Effect.ignore(send(session, { method: "DELETE" })),
  };
}

/** Sends the bytes of a whole file at once. */
function wholeFilesTo(
  { send }: Calls,
  { begin }: Pick<ReturnType<typeof uploadsTo>, "begin">,
) {
  return {
    /** `NotFound` is for the folder. */
    put: Effect.fnUntraced(function* ({ body, ...file }: NewGoogleContents) {
      const { size, folder } = file;
      const session = yield* begin(file);
      if (session === null) return;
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
      return yield* Effect.flatMap(lostUpload(answer, folder), Effect.fail);
    }),
  };
}

/** Sends the bytes of a file in parts. */
function partsWith({ send }: Calls) {
  /** Sends bytes, or none to only ask. Answers how many arrived in all. */
  const sendTo = Effect.fnUntraced(function* (
    session: string,
    size: number,
    { from, bytes }: { readonly from: number; readonly bytes: PartBytes },
  ): Effect.fn.Return<number, FullError | Unavailable> {
    const isAsking = bytes.length === 0;
    const range = isAsking ? "*" : `${from}-${from + bytes.length - 1}`;
    const answer = yield* send(session, {
      method: "PUT",
      headers: { "content-range": `bytes ${range}/${size}` },
      body: isAsking ? null : bytes,
      // Google says "go on" with the number of a redirect.
      redirect: "manual",
    });
    if (answer.ok || answer.status === Exists) return size;
    if (answer.status === GoOn) {
      const last = LastByte.exec(answer.headers.get("range") ?? "")?.[1];
      return last === undefined ? 0 : Number(last) + 1;
    }
    // Not the bytes that it waits for.
    if (answer.status === 400 && !isAsking) {
      return yield* sendTo(session, size, { from: 0, bytes: Nothing });
    }
    return yield* Effect.flatMap(lostUpload(answer, session), Effect.fail);
  });

  /**
   * Sends some bytes of a file of `size`. They have to come in order, each but
   * the last a multiple of 256 KiB, and can come again. A file without any is
   * made by sending none.
   */
  const sendPart = Effect.fnUntraced(function* (
    session: string,
    size: number,
    { from, bytes }: { readonly from: number; readonly bytes: PartBytes },
  ) {
    const end = from + bytes.length;
    let there = from;
    for (let time = 0; time < Tries; time++) {
      const rest = bytes.subarray(there - from);
      there = yield* sendTo(session, size, { from: there, bytes: rest });
      if (there >= end) return;
      if (there < from) break;
    }
    return yield* unavailable("Google Drive waits for other bytes");
  });

  return { sendPart };
}

type FileUrl = (id: string) => string;

/** Whether a file is there, its bytes, and its way to the bin. */
function keptFiles(fileUrl: FileUrl, { ask }: Calls) {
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
    isThere,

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

/** What is asked of the drive as a whole. */
function driveOf(url: string, { ask }: Calls) {
  /** For what is not about one file. */
  const askAll = (path: string) =>
    ask(`${url}/drive/v3/${path}`, Root).pipe(
      Effect.catchTag("NotFound", (gone) => Effect.fail(unavailable(gone))),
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
  };
}

const makeFolderIn =
  (files: string, { askToWrite }: Calls) =>
  (
    folder: string,
    name: string,
  ): Effect.Effect<string, FullError | NotFoundError | Unavailable> =>
    askToWrite(`${files}?fields=id`, folder, {
      method: "POST",
      body: JSON.stringify({ name, parents: [folder], mimeType: FolderType }),
    }).pipe(
      Effect.flatMap(read(MadeSchema)),
      Effect.map(({ id }) => id),
    );

export function makeGoogleContents({
  token,
  url = GoogleSite,
  fetch,
}: GoogleContentsOptions) {
  const calls = callsWith({ token, ...(fetch && { fetch }) });
  const files = `${url}/drive/v3/files`;
  const uploads = uploadsTo(url, token, calls);
  return {
    ...driveOf(url, calls),
    ...keptFiles((id) => `${files}/${encodeURIComponent(id)}`, calls),
    ...uploads,
    ...wholeFilesTo(calls, uploads),
    ...partsWith(calls),
    makeFolder: makeFolderIn(files, calls),
  };
}

export type GoogleContents = ReturnType<typeof makeGoogleContents>;
