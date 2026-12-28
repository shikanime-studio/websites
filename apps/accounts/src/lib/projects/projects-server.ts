import type { Caller } from "@shikanime-studio/app/access/caller";
import type { ProjectStore } from "./projects";
import { NotAuthorized } from "@shikanime-studio/app/access/not-authorized";
import {
  ProjectsAccess,
  ProjectsApi,
  ProjectsCaller,
} from "@shikanime-studio/app/access/projects";
import { accessScopes } from "@shikanime-studio/app/access/scopes";
import { and, eq } from "drizzle-orm";
import { Context, Effect, Layer } from "effect";
import {
  HttpRouter,
  HttpServer,
  HttpServerError,
  HttpServerRequest,
  HttpServerResponse,
} from "effect/http";
import { HttpApiBuilder } from "effect/http-api";
import { oauthConsents } from "../../schema";
import { normalizeScopes } from "../scopes";
import {
  deleteProject,
  getProject,
  listProjects,
  makeProject,
  putInProject,
  removePerson,
  renameProject,
} from "./projects";

type FindCaller = (headers: Headers) => Promise<Caller | null>;

export interface ProjectsServerOptions extends ProjectStore {
  /** Which app asks and for whom, with each of the two permissions. */
  readonly callers: { readonly read: FindCaller; readonly make: FindCaller };
}

class ProjectsServer extends Context.Service<
  ProjectsServer,
  ProjectsServerOptions
>()("@shikanime-studio/accounts/ProjectsServer") {}

const scopeOf = {
  read: accessScopes.projects,
  make: accessScopes["project-making"],
} as const;

/** A token still works after it was taken back. What was allowed does not. */
async function isStillAllowed(
  { db }: ProjectStore,
  { app, subject }: Caller,
  can: keyof typeof scopeOf,
): Promise<boolean> {
  const consents = await db
    .select({ scopes: oauthConsents.scopes })
    .from(oauthConsents)
    .where(
      and(eq(oauthConsents.userId, subject), eq(oauthConsents.clientId, app)),
    );
  return consents.some(({ scopes }) =>
    normalizeScopes(scopes).includes(scopeOf[can]),
  );
}

async function callerOf(
  headers: Headers,
  options: ProjectsServerOptions,
): Promise<(typeof ProjectsCaller)["Service"] | null> {
  for (const can of ["make", "read"] as const) {
    const caller = await options.callers[can](headers);
    if (caller && (await isStillAllowed(options, caller, can))) {
      return { person: caller.subject, app: caller.app, can };
    }
  }
  return null;
}

const Access = Layer.effect(
  ProjectsAccess,
  Effect.map(
    ProjectsServer,
    (options) => (answer) =>
      Effect.gen(function* () {
        const { headers } = yield* HttpServerRequest.HttpServerRequest;
        const caller = yield* Effect.promise(() =>
          callerOf(new Headers(headers), options),
        );
        if (!caller) return yield* new NotAuthorized();
        return yield* Effect.provideService(answer, ProjectsCaller, caller);
      }),
  ),
);

/** To look: at every project, or only at those that the app made. */
const looking = Effect.map(ProjectsCaller, ({ person, app, can }) => ({
  person,
  app: can === "read" ? null : app,
}));

/** To change something, which seeing projects does not allow. */
const making = Effect.flatMap(ProjectsCaller, ({ person, app, can }) =>
  can === "make"
    ? Effect.succeed({ person, app })
    : Effect.fail(new NotAuthorized()),
);

const ProjectsHandlers = HttpApiBuilder.group(
  ProjectsApi,
  "projects",
  (handlers) =>
    handlers
      .handle("list", () =>
        Effect.gen(function* () {
          return yield* listProjects(yield* ProjectsServer, yield* looking);
        }),
      )
      .handle("get", ({ params: { project } }) =>
        Effect.gen(function* () {
          return yield* getProject(
            yield* ProjectsServer,
            yield* looking,
            project,
          );
        }),
      )
      .handle("make", ({ payload }) =>
        Effect.gen(function* () {
          const asker = yield* making;
          return yield* makeProject(yield* ProjectsServer, asker, payload);
        }),
      )
      .handle("rename", ({ params: { project }, payload: { name } }) =>
        Effect.gen(function* () {
          const asker = yield* making;
          yield* renameProject(yield* ProjectsServer, asker, project, name);
        }),
      )
      .handle("remove", ({ params: { project } }) =>
        Effect.gen(function* () {
          yield* deleteProject(yield* ProjectsServer, yield* making, project);
        }),
      )
      .handle("setRole", ({ params: { project, person }, payload: { role } }) =>
        Effect.gen(function* () {
          const asker = yield* making;
          const store = yield* ProjectsServer;
          yield* putInProject(store, asker, project, person, role);
        }),
      )
      .handle("removePerson", ({ params: { project, person } }) =>
        Effect.gen(function* () {
          const asker = yield* making;
          yield* removePerson(yield* ProjectsServer, asker, project, person);
        }),
      ),
);

const Api = HttpApiBuilder.layer(ProjectsApi).pipe(
  Layer.provide(ProjectsHandlers),
  Layer.provide(Access),
  Layer.provide(HttpServer.layerServices),
);

/**
 * One request of another app of the studio, in someone's name. The cookies of
 * a browser count for nothing here: only what Accounts signed does.
 */
export async function projectsHttp(
  request: Request,
  options: ProjectsServerOptions,
): Promise<Response> {
  const answer = await Effect.gen(function* () {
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
    Effect.provideService(ProjectsServer, options),
    Effect.provide(HttpServer.layerServices),
    Effect.runPromise,
  );
  answer.headers.set("cache-control", "private, no-store");
  return answer;
}
