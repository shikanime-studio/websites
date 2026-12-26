import type { SessionUser } from "./contract";
import type { DriveFiles, DriveStore } from "./drive-store";
import { Denied } from "@shikanime-studio/vfs";
import {
  DriveAccess,
  DriveApi,
  DriveOwner,
  PartSize,
} from "@shikanime-studio/vfs/drive";
import { Context, Effect, Layer } from "effect";
import {
  Etag,
  HttpRouter,
  HttpServerRequest,
  HttpServerResponse,
} from "effect/http";
import { HttpApiBuilder } from "effect/http-api";
import { makeDriveStore } from "./drive-store";

/** What one person can keep. Decimal, as drives count. */
export const DRIVE_QUOTA_BYTES = 100 * 1000 ** 3;

export type DriveUser = Pick<SessionUser, "id" | "email"> & {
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

/** Everything goes through here, so nothing is done without an owner. */
const withDrive = <A, E, R>(
  use: (drive: DriveStore) => Effect.Effect<A, E, R>,
) =>
  Effect.gen(function* () {
    const { quota = DRIVE_QUOTA_BYTES, ...files } = yield* DriveServer;
    const { id } = yield* DriveOwner;
    return yield* use(makeDriveStore(files, { id, quota }));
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

const Access = Layer.effect(
  DriveAccess,
  Effect.map(
    DriveServer,
    ({ whoIs, owners }) =>
      (answer) =>
        Effect.gen(function* () {
          const { headers } = yield* HttpServerRequest.HttpServerRequest;
          const user = yield* Effect.promise(() => whoIs(new Headers(headers)));
          if (!user || !hasDrive(user, owners)) return yield* new Denied();
          return yield* Effect.provideService(answer, DriveOwner, {
            id: user.id,
          });
        }),
  ),
);

const Api = HttpApiBuilder.layer(DriveApi).pipe(
  Layer.provide(DriveHandlers),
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
    Effect.map((response) => HttpServerResponse.toWeb(response)),
    Effect.scoped,
    Effect.provideService(DriveServer, options),
    Effect.runPromise as (
      effect: Effect.Effect<Response, unknown, unknown>,
    ) => Promise<Response>,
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
    "vary": "origin",
    // Files are for programs. A page inside one must never run here.
    "content-security-policy": "sandbox; default-src 'none'",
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
  const answer = await run(request, options);
  for (const [name, value] of answer.headers) {
    if (!headers.has(name)) headers.set(name, value);
  }
  return new Response(answer.body, { status: answer.status, headers });
}
