import type { Unavailable } from "@shikanime-studio/vfs";
import type { ProjectsOf } from "../projects/project-folders";
import type { DriveUser } from "./drive-owner";
import type { DriveFiles, DriveSpace, DriveStore } from "./drive-store";
import { Denied } from "@shikanime-studio/vfs";
import {
  DriveAccess,
  DriveApi,
  DriveOwner,
  FoldersAccess,
  PartSize,
  ProjectFoldersApi,
} from "@shikanime-studio/vfs/drive";
import { Context, Effect, Layer, Stream } from "effect";
import {
  HttpRouter,
  HttpServer,
  HttpServerError,
  HttpServerRequest,
  HttpServerResponse,
} from "effect/http";
import { HttpApiBuilder } from "effect/http-api";
import { partOf } from "../byte-range";
import { downloadHeaders, previewHeaders } from "../file-headers";
import { foldersOf, spaceIn } from "../projects/project-folders";
import { makeLink, TransfertDriveApi } from "./drive-link";
import { hasDrive } from "./drive-owner";
import { makeDriveStore } from "./drive-store";

/** What one person can keep: 100 GB, as the page counts them. */
export const DRIVE_QUOTA_BYTES = 100 * 1024 ** 3;

export interface DriveServerOptions extends DriveFiles {
  /** Who is signed in, from the headers of a request. */
  readonly whoIs: (headers: Headers) => Promise<DriveUser | null>;
  readonly owners: string | undefined;
  /** The sites whose pages may use the drive. */
  readonly origins: readonly string[];
  /** Those whose pages may use the folders of projects, and no own drive. */
  readonly projectOrigins?: readonly string[];
  readonly quota?: number;
  /** The projects of someone, from Accounts. */
  readonly projectsOf: ProjectsOf;
}

/** One request: what it is about, and whether who asks may reach that. */
interface DriveRequest extends DriveServerOptions {
  readonly user: Effect.Effect<DriveUser, Denied>;
  readonly space: Effect.Effect<DriveSpace, Denied | Unavailable>;
}

class DriveServer extends Context.Service<DriveServer, DriveRequest>()(
  "@shikanime-studio/transfert/DriveServer",
) {}

/**
 * Finds the drive that is asked for: the folder of `project`, for the people in
 * it, or else someone's own, for who has one.
 */
const requestOf = Effect.fnUntraced(function* (
  headers: Headers,
  options: DriveServerOptions,
  project: string | undefined,
) {
  const { owners, quota = DRIVE_QUOTA_BYTES } = options;
  // Asked at the door and again behind it, but found once.
  const user = yield* Effect.cached(
    Effect.flatMap(
      Effect.promise(() => options.whoIs(headers)),
      (user) => (user ? Effect.succeed(user) : Effect.fail(new Denied())),
    ),
  );
  const space = yield* Effect.cached(
    Effect.gen(function* () {
      const found = yield* user;
      if (project !== undefined) {
        return yield* spaceIn({ ...options, quota }, found.id, project);
      }
      const own: DriveSpace = { id: found.id, quota };
      return hasDrive(found, owners) ? own : yield* new Denied();
    }),
  );
  return { ...options, user, space } satisfies DriveRequest;
});

/** Everything goes through here, so nothing is done without an owner. */
const withDrive = <A, E, R>(
  use: (drive: DriveStore) => Effect.Effect<A, E, R>,
) =>
  Effect.gen(function* () {
    const { space, ...files } = yield* DriveServer;
    return yield* use(makeDriveStore(files, yield* space));
  });

const DriveHandlers = HttpApiBuilder.group(DriveApi, "drive", (handlers) =>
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
    ({ space }) =>
      (answer) =>
        Effect.flatMap(space, ({ id }) =>
          Effect.provideService(answer, DriveOwner, { id }),
        ),
  ),
);

const FoldersHandlers = HttpApiBuilder.group(
  ProjectFoldersApi,
  "folders",
  (handlers) =>
    handlers.handle("folders", () =>
      Effect.gen(function* () {
        const { id } = yield* DriveOwner;
        return yield* foldersOf(yield* DriveServer, id);
      }),
    ),
);

const SignedInAccess = Layer.effect(
  FoldersAccess,
  Effect.map(
    DriveServer,
    ({ user }) =>
      (answer) =>
        Effect.flatMap(user, ({ id }) =>
          Effect.provideService(answer, DriveOwner, { id }),
        ),
  ),
);

/** What can be asked, by what it is about. */
const apis = {
  own: HttpApiBuilder.layer(TransfertDriveApi).pipe(
    Layer.provide([DriveHandlers, LinkHandlers]),
    Layer.provide(Access),
    Layer.provide(HttpServer.layerServices),
  ),
  // No links here: with one, people outside the project would have the files.
  project: HttpApiBuilder.layer(DriveApi).pipe(
    Layer.provide(DriveHandlers),
    Layer.provide(Access),
    Layer.provide(HttpServer.layerServices),
  ),
  folders: HttpApiBuilder.layer(ProjectFoldersApi).pipe(
    Layer.provide(FoldersHandlers),
    Layer.provide(SignedInAccess),
    Layer.provide(HttpServer.layerServices),
  ),
};

const run = (
  request: Request,
  options: DriveRequest,
  about: keyof typeof apis,
) =>
  Effect.gen(function* () {
    const handler = yield* HttpRouter.toHttpEffect(apis[about]);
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
    Effect.provide(HttpServer.layerServices),
    Effect.runPromise,
  );

const FilePath = /^\/api\/drive\/entries\/([^/]+)\/file$/;

/**
 * A file for the browser itself: to save, or with `?preview` to show on the
 * page. It takes a `Range`, so a video can start in the middle.
 */
const sendFile = (id: string, request: Request, options: DriveRequest) =>
  Effect.gen(function* () {
    const drive = makeDriveStore(options, yield* options.space);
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

/** The folder of a project, and what is asked in it. */
const InProject = /^\/projects\/([\w-]{1,64})(\/api\/drive\/.*)$/;
/** Which folders there are. */
const FoldersPath = /^\/api\/projects\/?$/;

/**
 * One request to the drive, or to the folder of a project, which has the same
 * API below its own address.
 *
 * It comes with the cookies of whoever is signed in, from whatever page asks.
 * So a page of another site is turned away before anything is looked at.
 */
export async function driveHttp(
  request: Request,
  options: DriveServerOptions,
): Promise<Response> {
  const origin = request.headers.get("origin");
  const url = new URL(request.url);
  const isFolders = FoldersPath.test(url.pathname);
  const [, project, rest] = InProject.exec(url.pathname) ?? [];
  const { origins, projectOrigins = [] } = options;
  const allowed =
    isFolders || project !== undefined
      ? [...origins, ...projectOrigins]
      : origins;
  const isKnown = origin !== null && allowed.includes(origin);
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
  if (rest !== undefined) url.pathname = rest;
  const asked = await Effect.runPromise(
    requestOf(request.headers, options, project),
  );
  const inside = rest === undefined ? request : new Request(url, request);
  const [, file] = FilePath.exec(url.pathname) ?? [];
  if (file !== undefined && request.method === "GET") {
    const answer = await sendFile(file, inside, asked);
    for (const [name, value] of headers) answer.headers.set(name, value);
    return answer;
  }
  // The rest is for programs. A page inside a file must never run here.
  headers.set("content-security-policy", "sandbox; default-src 'none'");
  const answer = await run(
    inside,
    asked,
    isFolders ? "folders" : project === undefined ? "own" : "project",
  );
  for (const [name, value] of answer.headers) {
    if (!headers.has(name)) headers.set(name, value);
  }
  return new Response(answer.body, { status: answer.status, headers });
}
