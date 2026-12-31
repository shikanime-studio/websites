import type { Layer } from "effect";
import type { FindCaller } from "./boxes";
import type { OpenBox, Store } from "./store";
import { DriveBox } from "@shikanime-studio/boites-sdk/boxes";
import { partOf } from "@shikanime-studio/preview/byte-range";
import {
  downloadHeaders,
  previewHeaders,
} from "@shikanime-studio/preview/file-headers";
import { Denied } from "@shikanime-studio/vfs";
import { Effect, ErrorReporter } from "effect";
import { openBox } from "./boxes";
import { readContent } from "./contents";
import { findFile } from "./entries";

export interface FileOptions {
  readonly store: Store;
  readonly callerOf: FindCaller;
  readonly telemetry: Layer.Layer<never>;
}

export const refuse = (status: number) => () =>
  Effect.succeed(
    new Response(null, {
      status,
      headers: { "cache-control": "private, no-store" },
    }),
  );

/** The headers of the file, whichever part of it is asked for. */
function headersFor(request: Request, name: string) {
  const isPreview = new URL(request.url).searchParams.has("preview");
  const headers = new Headers(
    isPreview ? previewHeaders(name) : downloadHeaders(name),
  );
  headers.set("accept-ranges", "bytes");
  headers.set("cache-control", "private, no-store");
  return headers;
}

/** The part that is asked for, which is all of it unless the request says so. */
function askedPart(request: Request, size: number) {
  const part = partOf(request.headers.get("range"), size);
  if (part === "none") {
    return {
      status: 416,
      headers: { "content-range": `bytes */${String(size)}` },
    } as const;
  }
  const { offset, length } = part ?? { offset: 0, length: size };
  const last = String(offset + length - 1);
  return {
    status: part ? 206 : 200,
    range: { offset, length },
    headers: {
      "content-length": String(length),
      ...(part && {
        "content-range": `bytes ${String(offset)}-${last}/${String(size)}`,
      }),
    },
  } as const;
}

export interface Answered {
  /** For who asks, where it is not found. */
  readonly id: string;
  readonly revision: string;
  readonly name: string;
  readonly size: number;
}

/** The bytes of a file, or the part that is asked for. */
export const answerContent = Effect.fnUntraced(function* (
  store: Store,
  box: Pick<OpenBox, "id" | "owner">,
  request: Request,
  { id, revision, name, size }: Answered,
) {
  const { status, headers, range } = askedPart(request, size);
  const all = headersFor(request, name);
  for (const [key, value] of Object.entries(headers)) all.set(key, value);
  if (!range) return new Response(null, { status, headers: all });
  const body = yield* readContent(store, box, { id, revision }, range);
  return new Response(body, { status, headers: all });
});

/**
 * A file of someone's own folders, for the browser itself: to save, or with
 * `?preview` to show on the page. It takes a `Range`, so a video can start in
 * the middle.
 */
export const answerFile = (
  request: Request,
  id: string,
  { store, callerOf, telemetry }: FileOptions,
): Promise<Response> =>
  Effect.gen(function* () {
    const caller = yield* callerOf(request.headers);
    if (!caller) return yield* new Denied();
    const box = yield* openBox(store, caller, DriveBox);
    const file = yield* findFile(store, box, id);
    return yield* answerContent(store, box, request, {
      ...{ id, revision: file.contentId },
      ...{ name: file.name, size: file.sizeBytes },
    });
  }).pipe(
    Effect.catchTags({
      Denied: refuse(403),
      NotFound: refuse(404),
      Unavailable: refuse(503),
    }),
    Effect.tapCause(ErrorReporter.report),
    Effect.provide(telemetry),
    Effect.runPromise,
  );
