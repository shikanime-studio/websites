import type { StudioUser } from "@shikanime-studio/app/auth/session";
import type { DriveFiles, DriveStore } from "./drive-store";
import { Denied } from "@shikanime-studio/vfs";
import { DriveAccess, DriveOwner, PartSize } from "@shikanime-studio/vfs/drive";
import { Context, Effect, Layer, Stream } from "effect";
import {
  Etag,
  HttpRouter,
  HttpServerError,
  HttpServerRequest,
  HttpServerResponse,
} from "effect/http";
import { HttpApiBuilder } from "effect/http-api";
import { partOf } from "../byte-range";
import { downloadHeaders, previewHeaders } from "../file-headers";
import { makeLink, TransfertDriveApi } from "./drive-link";
import { makeDriveStore } from "./drive-store";

/** What one person can keep: 100 GB, as the page counts them. */
export const DRIVE_QUOTA_BYTES = 100 * 1024 ** 3;

export type DriveUser = Pick<StudioUser, "id" | "email"> & {
  readonly emailVerified: boolean;
};

/**
 * Whether this person has a drive. `owners` are the addresses that do, apart
 * by commas: a secret, since the code is public. Without it, nobody has.
 */
export function hasDrive(
  user: Pick<DriveUser, "email" | "emailVerified">,
  owners: string | undefined,
): boolean {
  const listed = (owners ?? "")
    .split(",")
    .map((owner) => owner.trim().toLowerCase())
    .filter((owner) => owner !== "");
  return user.emailVerified && listed.includes(user.email.toLowerCase());
}

export interface DriveServerOptions extends DriveFiles {
  /** Who is signed in, from the headers of a request. */
  readonly whoIs: (headers: Headers) => Promise<DriveUser | null>;
  readonly owners: string | undefined;
  /** The sites whose pages may use the drive. */
  readonly origins: readonly string[];
  readonly quota?: number;
}

class DriveServer extends Context.Service<DriveServer, DriveServerOptions>()(
  "@shikanime-studio/transfert/DriveServer",
) {}

/** Who has a drive, and asks for something in it. */
const ownerOf = (
  headers: Headers,
  { whoIs, owners }: DriveServerOptions,
): Effect.Effect<DriveUser, Denied> =>
  Effect.gen(function* () {
    const user = yield* Effect.promise(() => whoIs(headers));
    return user && hasDrive(user, owners) ? user : yield* new Denied();
  });

/** Everything goes through here, so nothing is done without an owner. */
const withDrive = <A, E, R>(
  use: (drive: DriveStore) => Effect.Effect<A, E, R>,
) =>
  Effect.gen(function* () {
    const { quota = DRIVE_QUOTA_BYTES, ...files } = yield* DriveServer;
    const { id } = yield* DriveOwner;
    return yield* use(makeDriveStore(files, { id, quota }));
  });

const DriveHandlers = HttpApiBuilder.group(
  TransfertDriveApi,
  "drive",
  (handlers) =>
    handlers
      .handle("usage", () => withDrive(({ usage }) => usage))
      .handle("list", ({ params: { id } }) =>
        withDrive((drive) => drive.list(id)),
      )
      .handle("makeFolder", ({ params: { id }, payload: { name } }) =>
        withDrive((drive) => drive.makeFolder(id, name)),
      )
      .handle("stat", ({ params: { id } }) =>
        withDrive((drive) => drive.stat(id)),
      )
      .handle("remove", ({ params: { id } }) =>
        withDrive((drive) => drive.remove(id)),
      )
      .handle("read", ({ params: { id }, query }) =>
        withDrive((drive) => drive.read(id, query)),
      )
      .handle("begin", ({ payload }) =>
        withDrive((drive) => drive.begin(payload)),
      )
      .handle("fill", ({ params: { id, part }, payload }) =>
        withDrive((drive) => drive.fill(id, part, payload)),
      )
      .handle("finish", ({ params: { id } }) =>
        withDrive((drive) => drive.finish(id)),
      )
      .handle("cancel", ({ params: { id } }) =>
        withDrive((drive) => drive.cancel(id)),
      ),
);

const LinkHandlers = HttpApiBuilder.group(
  TransfertDriveApi,
  "links",
  (handlers) =>
    handlers.handle("makeLink", ({ payload }) =>
      Effect.gen(function* () {
        const files = yield* DriveServer;
        const { id } = yield* DriveOwner;
        return yield* withDrive((drive) =>
          makeLink(files, drive, id, payload.files),
        );
      }),
    ),
);

const Access = Layer.effect(
  DriveAccess,
  Effect.map(
    DriveServer,
    (options) => (answer) =>
      Effect.gen(function* () {
        const { headers } = yield* HttpServerRequest.HttpServerRequest;
        const { id } = yield* ownerOf(new Headers(headers), options);
        return yield* Effect.provideService(answer, DriveOwner, { id });
      }),
  ),
);

const Api = HttpApiBuilder.layer(TransfertDriveApi).pipe(
  Layer.provide([DriveHandlers, LinkHandlers]),
  Layer.provide(Access),
  Layer.provide(Etag.layer),
);

const run = (request: Request, options: DriveServerOptions) =>
  Effect.gen(function* () {
    const handler = yield* HttpRouter.toHttpEffect(Api);
    return yield* Effect.provideService(
      handler,
      HttpServerRequest.HttpServerRequest,
      HttpServerRequest.fromWeb(request),
    );
  }).pipe(
    // A request that makes no sense is answered so, instead of breaking.
    Effect.catchCause((cause) =>
      Effect.map(
        HttpServerError.causeResponse(cause),
        ([response]) => response,
      ),
    ),
    Effect.map((response) => HttpServerResponse.toWeb(response)),
    Effect.scoped,
    Effect.provideService(DriveServer, options),
    Effect.runPromise as (
      effect: Effect.Effect<Response, unknown, unknown>,
    ) => Promise<Response>,
  );

const FilePath = /^\/api\/drive\/entries\/([^/]+)\/file$/;

/**
 * A file for the browser itself: to save, or with `?preview` to show on the
 * page. It takes a `Range`, so a video can start in the middle.
 */
const sendFile = (id: string, request: Request, options: DriveServerOptions) =>
  Effect.gen(function* () {
    const owner = yield* ownerOf(request.headers, options);
    const drive = makeDriveStore(options, {
      id: owner.id,
      quota: options.quota ?? DRIVE_QUOTA_BYTES,
    });
    const file = yield* drive.stat(id);
    if (file.kind === "folder") return new Response(null, { status: 404 });
    const { name, size } = file;
    const isPreview = new URL(request.url).searchParams.has("preview");
    const headers = new Headers(
      isPreview ? previewHeaders(name) : downloadHeaders(name),
    );
    headers.set("accept-ranges", "bytes");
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
    const bytes = yield* drive.read(id, { offset, length });
    const body = yield* Stream.toReadableStreamEffect(bytes);
    return new Response(body, { status: part ? 206 : 200, headers });
  }).pipe(
    Effect.catchTags({
      Denied: () => Effect.succeed(new Response(null, { status: 403 })),
      NotFound: () => Effect.succeed(new Response(null, { status: 404 })),
      Unavailable: () => Effect.succeed(new Response(null, { status: 503 })),
    }),
    Effect.runPromise,
  );

/**
 * One request to the drive.
 *
 * It comes with the cookies of whoever is signed in, from whatever page asks.
 * So a page of another site is turned away before anything is looked at.
 */
export async function driveHttp(
  request: Request,
  options: DriveServerOptions,
): Promise<Response> {
  const origin = request.headers.get("origin");
  const isKnown = origin !== null && options.origins.includes(origin);
  if (origin !== null && !isKnown) return new Response(null, { status: 403 });

  const headers = new Headers({
    "cache-control": "private, no-store",
    "cross-origin-resource-policy": "same-site",
    vary: "origin",
    "x-content-type-options": "nosniff",
  });
  if (isKnown) {
    headers.set("access-control-allow-origin", origin);
    headers.set("access-control-allow-credentials", "true");
  }
  if (request.method === "OPTIONS") {
    headers.set("access-control-allow-methods", "GET, POST, PUT, DELETE");
    headers.set("access-control-allow-headers", "content-type");
    headers.set("access-control-max-age", "7200");
    return new Response(null, { status: 204, headers });
  }
  if (Number(request.headers.get("content-length")) > PartSize) {
    return new Response(null, { status: 413, headers });
  }
  const [, file] = FilePath.exec(new URL(request.url).pathname) ?? [];
  if (file !== undefined && request.method === "GET") {
    const answer = await sendFile(file, request, options);
    for (const [name, value] of headers) answer.headers.set(name, value);
    return answer;
  }
  // The rest is for programs. A page inside a file must never run here.
  headers.set("content-security-policy", "sandbox; default-src 'none'");
  const answer = await run(request, options);
  for (const [name, value] of answer.headers) {
    if (!headers.has(name)) headers.set(name, value);
  }
  return new Response(answer.body, { status: answer.status, headers });
}
