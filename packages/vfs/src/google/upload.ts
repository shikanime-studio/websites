import type { Contents } from "../vfs";
import type { Calls, Request, Response } from "./calls";
import type { GoogleFile } from "./contract";
import { Effect, Option, Stream } from "effect";
import { Headers, HttpClientRequest } from "effect/http";
import { inParts } from "../parts";
import { fileFrom, patiently, refusal, unavailable } from "./calls";
import { GoogleFields } from "./contract";

/** Sending contents to Google Drive, which takes them in parts. */

type Bytes = Uint8Array<ArrayBuffer>;

/** Of a range such as `bytes=0-42`. */
const LastByte = /-(\d+)$/;

/** How many bytes have arrived, as Google tells it. */
const arrivedIn = ({ headers }: Response): number => {
  const range = Option.getOrElse(Headers.get(headers, "range"), () => "");
  const last = LastByte.exec(range)?.[1];
  return last === undefined ? 0 : Number(last) + 1;
};

/** What is gone is the upload, and not what it was for. */
const lostUpload = (answer: Response, id: string) =>
  Effect.map(refusal(answer, id), (error) =>
    error._tag === "NotFound"
      ? unavailable("Google Drive forgot the upload")
      : error,
  );

interface UploadOf {
  /** The address for the bytes, a secret of its own that outlives the token. */
  readonly session: string;
  readonly size: number;
  /** What the upload is for. */
  readonly id: string;
}

/** Sends a range of bytes, or `*` with none to only ask how many arrived. */
const putWith = ({ send }: Calls, { session, size, id }: UploadOf) =>
  Effect.fnUntraced(function* (range: string, part: Bytes = new Uint8Array()) {
    const answer = yield* send(
      HttpClientRequest.put(session).pipe(
        HttpClientRequest.setHeader("Content-Range", `bytes ${range}/${size}`),
        HttpClientRequest.bodyUint8Array(part),
      ),
    );
    if (answer.status === 200 || answer.status === 201) {
      return yield* fileFrom(answer);
    }
    if (answer.status === 308) return arrivedIn(answer);
    return yield* Effect.flatMap(lostUpload(answer, id), Effect.fail);
  });

/** Sends one part, from where it broke off. Answers the file after the last. */
const sendPartWith = (calls: Calls, upload: UploadOf) => {
  const put = putWith(calls, upload);
  const { size } = upload;
  return (part: Bytes, start: number) => {
    const end = start + part.length;
    let from = start;
    let isSure = true;
    const next = () =>
      size === 0
        ? put("*", part)
        : put(`${from}-${end - 1}`, part.subarray(from - start));
    const once = Effect.gen(function* () {
      for (;;) {
        const isSending = isSure;
        // Until an answer says how much of it arrived.
        isSure = false;
        const answer: GoogleFile | number = yield* isSending
          ? next()
          : put("*");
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
};

/** Gets ready for an upload, and answers the address for its bytes. */
const beginWith = Effect.fnUntraced(function* (
  { askToWrite }: Calls,
  begin: Request,
  metadata: object,
  { size, id }: Omit<UploadOf, "session">,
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
  const session = Option.getOrUndefined(Headers.get(begun.headers, "location"));
  return session ?? (yield* unavailable("No place to upload"));
});

/**
 * Sends contents in parts, each again from where it broke off. There is no
 * file, or no change to it, before the last one is complete.
 */
export const makeUpload = (calls: Calls, partSize: number) =>
  Effect.fnUntraced(function* <E>(
    begin: Request,
    metadata: object,
    id: string,
    { size, bytes }: Contents<E>,
  ) {
    const session = yield* beginWith(calls, begin, metadata, { size, id });
    const sendPart = sendPartWith(calls, { session, size, id });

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
