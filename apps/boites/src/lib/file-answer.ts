import type { BoxCaller } from "@shikanime-studio/boites-sdk/boxes";
import type { Layer } from "effect";
import type { Store } from "./store";
import { DriveBox } from "@shikanime-studio/boites-sdk/boxes";
import { partOf } from "@shikanime-studio/preview/byte-range";
import {
  downloadHeaders,
  previewHeaders,
} from "@shikanime-studio/preview/file-headers";
import { Denied, Unavailable } from "@shikanime-studio/vfs";
import { Effect, ErrorReporter, Stream } from "effect";
import { openBox } from "./boxes";
import { readContent } from "./contents";
import { findFile } from "./entries";

export interface FileOptions {
  readonly store: Store;
  readonly callerOf: (
    headers: Headers,
  ) => Promise<(typeof BoxCaller)["Service"] | null>;
  readonly telemetry: Layer.Layer<never>;
}

const refuse = (status: number) => () =>
  Effect.succeed(
    new Response(null, {
      status,
      headers: { "cache-control": "private, no-store" },
    }),
  );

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
    const caller = yield* Effect.tryPromise({
      try: () => callerOf(request.headers),
      catch: () => new Unavailable({ message: "Nobody said who asks." }),
    });
    if (!caller) return yield* new Denied();
    const box = yield* openBox(store, caller, DriveBox);
    const {
      name,
      sizeBytes: size,
      contentId,
    } = yield* findFile(store, box, id);
    const isPreview = new URL(request.url).searchParams.has("preview");
    const headers = new Headers(
      isPreview ? previewHeaders(name) : downloadHeaders(name),
    );
    headers.set("accept-ranges", "bytes");
    headers.set("cache-control", "private, no-store");
    const part = partOf(request.headers.get("range"), size);
    if (part === "none") {
      headers.set("content-range", `bytes */${String(size)}`);
      return new Response(null, { status: 416, headers });
    }
    const { offset, length } = part ?? { offset: 0, length: size };
    headers.set("content-length", String(length));
    if (part) {
      headers.set(
        "content-range",
        `bytes ${String(offset)}-${String(offset + length - 1)}/${String(size)}`,
      );
    }
    const bytes = yield* readContent(
      store,
      box,
      { id, revision: contentId },
      { offset, length },
    );
    const body = yield* Stream.toReadableStreamEffect(bytes);
    return new Response(body, { status: part ? 206 : 200, headers });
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
