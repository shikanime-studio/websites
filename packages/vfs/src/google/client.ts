import type { Entry, FileEntry, FolderEntry } from "../entry";
import type { Denied } from "../errors";
import type { Contents, NewContents, NewFile } from "../vfs";
import type { GoogleFile } from "./contract";
import { Effect, Layer, Option, Schedule, Stream } from "effect";
import {
  FetchHttpClient,
  Headers,
  HttpClient,
  HttpClientRequest,
  HttpClientResponse,
} from "effect/http";
import {
  Changed,
  Denied as DeniedError,
  Full,
  NameTaken,
  NotFound,
  Unavailable,
} from "../errors";
import { inParts, ownBytes } from "../parts";
import { Vfs } from "../vfs";
import {
  FolderType,
  GoogleFields,
  GoogleFileSchema,
  GoogleList,
  GoogleProblem,
  GoogleSite,
  isNative,
  PartSize,
  quoted,
  Root,
  TooFast,
} from "./contract";

type Bytes = Uint8Array<ArrayBuffer>;
type Request = HttpClientRequest.HttpClientRequest;
type Response = HttpClientResponse.HttpClientResponse;

const PageSize = 1000;
/** Of a range such as `bytes=0-42`. */
const LastByte = /-(\d+)$/;
/** Again after 0.5, 1, 2 and 4 seconds. */
const Patience = Schedule.exponential("500 millis");
const Retries = 4;

const unavailable = (cause: unknown) =>
  new Unavailable({ message: String(cause) });

/** For what does no harm when it is done twice. */
const patiently = <A, E extends { readonly _tag: string }>(
  request: Effect.Effect<A, E>,
) =>
  Effect.retry(request, {
    schedule: Patience,
    times: Retries,
    while: ({ _tag }) => _tag === "Unavailable",
  });

/** What an answer that is not a success means, for what was asked about `id`. */
const refusal = Effect.fnUntraced(function* (response: Response, id: string) {
  const { status } = response;
  if (status === 404) return new NotFound({ id });
  if (status === 401) return new DeniedError();
  if (status !== 403) return unavailable(`Google Drive answered ${status}`);
  const reasons = yield* HttpClientResponse.schemaBodyJson(GoogleProblem)(
    response,
  ).pipe(
    Effect.map(({ error }) => error.errors?.map(({ reason }) => reason) ?? []),
    Effect.orElseSucceed((): readonly string[] => []),
  );
  // Going too fast is also a 403.
  if (reasons.some((reason) => TooFast.test(reason))) {
    return unavailable("Google Drive asks to slow down");
  }
  return reasons.includes("storageQuotaExceeded")
    ? new Full()
    : new DeniedError();
});

const folderOf = ({ id, name }: GoogleFile): FolderEntry => ({
  ...{ kind: "folder", id, name },
});
const fileOf = (file: GoogleFile): FileEntry => ({
  ...{ kind: "file", id: file.id, name: file.name },
  size: Number(file.size ?? 0),
  modifiedAt: Date.parse(file.modifiedTime),
  revision: file.headRevisionId ?? file.modifiedTime,
});
const entryOf = (file: GoogleFile): Entry =>
  file.mimeType === FolderType ? folderOf(file) : fileOf(file);

const isOlder = (one: GoogleFile, other: GoogleFile): boolean =>
  one.createdTime === other.createdTime
    ? one.id < other.id
    : one.createdTime < other.createdTime;

export interface GoogleOptions {
  /** What Google gave for this person. It is asked for before each request. */
  readonly token: Effect.Effect<string, Denied>;
  /** Where Google is, for tests. */
  readonly url?: string;
  /** Bytes sent at once: a multiple of 256 KiB, but for tests. */
  readonly partSize?: number;
}

export const makeGoogle = Effect.fnUntraced(function* ({
  token,
  url = GoogleSite,
  partSize = PartSize,
}: GoogleOptions) {
  const http = yield* HttpClient.HttpClient;
  const files = `${url}/drive/v3/files`;
  const uploads = `${url}/upload/drive/v3/files`;
  const fileUrl = (id: string) => `${files}/${encodeURIComponent(id)}`;

  /** The answer, whatever it is. Google does not allow a trace's headers. */
  const send = (request: Request): Effect.Effect<Response, Unavailable> =>
    http
      .execute(request)
      .pipe(
        Effect.provideService(HttpClient.TracerPropagationEnabled, false),
        Effect.mapError(unavailable),
      );
  /** `id` is what is not there when Google finds nothing. */
  const askToWrite = Effect.fnUntraced(function* (
    request: Request,
    id: string,
  ) {
    const answer = yield* send(
      HttpClientRequest.bearerToken(request, yield* token),
    );
    if (answer.status >= 200 && answer.status < 300) return answer;
    return yield* Effect.flatMap(refusal(answer, id), Effect.fail);
  });
  const ask = (request: Request, id: string) =>
    askToWrite(request, id).pipe(
      // No room is no reason not to read.
      Effect.catchTag("Full", (full) => Effect.fail(unavailable(full))),
    );
  const fileFrom = (answer: Response) =>
    Effect.mapError(
      HttpClientResponse.schemaBodyJson(GoogleFileSchema)(answer),
      unavailable,
    );

  const search = Effect.fnUntraced(function* (folder: string, also = "") {
    const found: GoogleFile[] = [];
    let page: string | undefined;
    do {
      const answer = yield* patiently(
        ask(
          HttpClientRequest.get(files, {
            urlParams: {
              q: `${quoted(folder)} in parents and trashed = false${also}`,
              fields: `nextPageToken,files(${GoogleFields})`,
              pageSize: PageSize,
              ...(page !== undefined && { pageToken: page }),
            },
          }),
          folder,
        ),
      );
      const part = yield* Effect.mapError(
        HttpClientResponse.schemaBodyJson(GoogleList)(answer),
        unavailable,
      );
      found.push(...part.files);
      page = part.nextPageToken;
    } while (page !== undefined);
    return found;
  });
  /** Google's search does not mind capitals, and we do. */
  const named = (folder: string, name: string) =>
    Effect.map(search(folder, ` and name = ${quoted(name)}`), (found) =>
      found.filter((file) => file.name === name),
    );

  /** What is in the bin is gone, although Google still answers for it. */
  const stat = Effect.fnUntraced(function* (id: string) {
    // It has an id of its own as well, and no more to tell.
    if (id === Root) return { kind: "folder", id, name: "" } satisfies Entry;
    const request = HttpClientRequest.get(fileUrl(id), {
      urlParams: { fields: GoogleFields },
    });
    const file = yield* patiently(ask(request, id)).pipe(
      Effect.flatMap(fileFrom),
    );
    if (file.trashed || isNative(file)) return yield* new NotFound({ id });
    return entryOf(file);
  });
  const statFile = Effect.fnUntraced(function* (id: string) {
    const entry = yield* stat(id);
    if (entry.kind !== "file") return yield* new NotFound({ id });
    return entry;
  });
  const checkFolder = Effect.fnUntraced(function* (id: string) {
    const { kind } = yield* stat(id);
    if (kind !== "folder") return yield* new NotFound({ id });
  });
  const together = { concurrency: "unbounded" } as const;

  const discard = (id: string) =>
    ask(
      HttpClientRequest.bodyJsonUnsafe(HttpClientRequest.patch(fileUrl(id)), {
        trashed: true,
      }),
      id,
    );

  /** Google keeps two files of one name, so we have to look. */
  const checkFree = Effect.fnUntraced(function* (folder: string, name: string) {
    const [, taken] = yield* Effect.all(
      [checkFolder(folder), named(folder, name)],
      together,
    );
    if (taken.length > 0) return yield* new NameTaken({ name });
  });
  /** Of those made at the same instant the first stays, on every device. */
  const settle = Effect.fnUntraced(function* (
    folder: string,
    made: GoogleFile,
  ) {
    const others = yield* named(folder, made.name);
    if (!others.some((other) => isOlder(other, made))) return made;
    yield* discard(made.id);
    return yield* new NameTaken({ name: made.name });
  });

  /**
   * Sends contents in parts, each again from where it broke off. There is no
   * file, or no change to it, before the last one is complete.
   */
  const upload = Effect.fnUntraced(function* <E>(
    begin: Request,
    metadata: object,
    id: string,
    { size, bytes }: Contents<E>,
  ) {
    const begun = yield* askToWrite(
      begin.pipe(
        HttpClientRequest.setUrlParams({
          uploadType: "resumable",
          fields: GoogleFields,
        }),
        HttpClientRequest.setHeader("X-Upload-Content-Length", String(size)),
        HttpClientRequest.bodyJsonUnsafe(metadata),
      ),
      id,
    );
    const session = Option.getOrUndefined(
      Headers.get(begun.headers, "location"),
    );
    if (session === undefined) return yield* unavailable("No place to upload");

    /** The file when that was all, or else how many bytes have arrived. */
    const put = Effect.fnUntraced(function* (range: string, part?: Bytes) {
      // The address is a secret of its own, and outlives the token.
      const answer = yield* send(
        HttpClientRequest.put(session).pipe(
          HttpClientRequest.setHeader(
            "Content-Range",
            `bytes ${range}/${size}`,
          ),
          HttpClientRequest.bodyUint8Array(part ?? new Uint8Array()),
        ),
      );
      if (answer.status === 200 || answer.status === 201) {
        return yield* fileFrom(answer);
      }
      if (answer.status !== 308) {
        const error = yield* refusal(answer, id);
        // What is gone is the upload, and not what it was for.
        return yield* error._tag === "NotFound"
          ? unavailable("Google Drive forgot the upload")
          : error;
      }
      const last = LastByte.exec(
        Option.getOrElse(Headers.get(answer.headers, "range"), () => ""),
      )?.[1];
      return last === undefined ? 0 : Number(last) + 1;
    });
    const sendPart = (part: Bytes, start: number) => {
      const end = start + part.length;
      let from = start;
      let isSure = true;
      const once = Effect.gen(function* () {
        for (;;) {
          const isSending = isSure;
          // Until an answer says how much of it arrived.
          isSure = false;
          const answer: GoogleFile | number = !isSending
            ? yield* put("*")
            : size === 0
              ? yield* put("*", part)
              : yield* put(`${from}-${end - 1}`, part.subarray(from - start));
          if (typeof answer !== "number") return answer;
          if (answer < start) return yield* unavailable("Bytes were lost");
          if (answer >= end && size > 0) return undefined;
          isSure = true;
          const isStuck = isSending && answer === from;
          from = answer;
          // Wait before the same bytes are sent again.
          if (isStuck) return yield* unavailable("Google Drive took nothing");
        }
      });
      return patiently(once);
    };

    // One part is held back, since the last one makes the file.
    let held: Bytes = new Uint8Array();
    let sent = 0;
    yield* Stream.runForEach(inParts(bytes, partSize), (part) =>
      Effect.gen(function* () {
        if (held.length > 0) yield* sendPart(held, sent);
        sent += held.length;
        held = part;
      }),
    );
    const file = yield* sendPart(held, sent);
    return file ?? (yield* unavailable("The upload did not end"));
  });

  return Vfs.from({
    // Google has no way to write only over a certain revision.
    abilities: { isShared: true, isOffline: false, isGuarded: false },
    root: Root,
    list: (folder) =>
      Effect.map(
        Effect.all([search(folder), checkFolder(folder)], together),
        ([found]) => found.filter((file) => !isNative(file)).map(entryOf),
      ),
    stat,
    read: (id, part) =>
      Stream.unwrap(
        Effect.gen(function* () {
          const request = HttpClientRequest.get(fileUrl(id), {
            urlParams: { alt: "media" },
          });
          const { size } = yield* statFile(id);
          const { offset, length } = part ?? { offset: 0, length: size };
          const end = Math.min(offset + length, size);
          if (offset >= end) return Stream.empty;
          const isAll = offset === 0 && end === size;
          const answer = yield* patiently(
            ask(
              isAll
                ? request
                : HttpClientRequest.setHeader(
                    request,
                    "Range",
                    `bytes=${offset}-${end - 1}`,
                  ),
              id,
            ),
          );
          return answer.stream.pipe(
            Stream.map(ownBytes),
            Stream.mapError(unavailable),
          );
        }),
      ),
    create: <E>({ folder, name, size, bytes }: NewFile<E>) =>
      Effect.gen(function* () {
        yield* checkFree(folder, name);
        const made = yield* upload(
          HttpClientRequest.post(uploads),
          { name, parents: [folder] },
          folder,
          { size, bytes },
        );
        return fileOf(yield* settle(folder, made));
      }),
    replace: <E>(id: string, { size, bytes, over }: NewContents<E>) =>
      Effect.gen(function* () {
        const { revision } = yield* statFile(id);
        if (over !== undefined && over !== revision) {
          return yield* new Changed({ id });
        }
        const file = yield* upload(
          HttpClientRequest.patch(`${uploads}/${encodeURIComponent(id)}`),
          {},
          id,
          { size, bytes },
        );
        return fileOf(file);
      }),
    makeFolder: Effect.fnUntraced(function* (folder: string, name: string) {
      yield* checkFree(folder, name);
      const answer = yield* askToWrite(
        HttpClientRequest.post(files, {
          urlParams: { fields: GoogleFields },
        }).pipe(
          HttpClientRequest.bodyJsonUnsafe({
            ...{ name, parents: [folder], mimeType: FolderType },
          }),
        ),
        folder,
      );
      return folderOf(yield* settle(folder, yield* fileFrom(answer)));
    }),
    /** Into the bin, where Google keeps it for 30 days. */
    remove: Effect.fnUntraced(function* (id: string) {
      if (id === Root) return yield* new NotFound({ id });
      yield* stat(id);
      yield* discard(id);
    }),
  });
});

/** Someone's Google Drive: what this app put there, and nothing else. */
export const layerGoogle = (options: GoogleOptions): Layer.Layer<Vfs> =>
  Layer.effect(Vfs, makeGoogle(options)).pipe(
    Layer.provide(FetchHttpClient.layer),
  );
