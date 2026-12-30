import type { Caller } from "@shikanime-studio/app/access/caller";
import type { ProjectStore } from "./projects";
import { NotAuthorized } from "@shikanime-studio/app/access/not-authorized";
import {
  ProjectsAccess,
  ProjectsApi,
  ProjectsCaller,
} from "@shikanime-studio/app/access/projects";
import { accessScopes } from "@shikanime-studio/app/access/scopes";
import { Context, Effect, Layer } from "effect";
import { HttpRouter, HttpServer, HttpServerRequest } from "effect/http";
import { HttpApiBuilder } from "effect/http-api";
import { answerApi } from "../answer-api";
import { isStillAllowed } from "../consents";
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
  /** Where its logs and traces go. */
  readonly telemetry?: Layer.Layer<never>;
}

class ProjectsServer extends Context.Service<
  ProjectsServer,
  ProjectsServerOptions
>()("@shikanime-studio/accounts/ProjectsServer") {}

const scopeOf = {
  read: accessScopes.projects,
  make: accessScopes["project-making"],
} as const;

async function callerOf(
  headers: Headers,
  options: ProjectsServerOptions,
): Promise<(typeof ProjectsCaller)["Service"] | null> {
  for (const can of ["make", "read"] as const) {
    const caller = await options.callers[can](headers);
    if (caller && (await isStillAllowed(options.db, caller, scopeOf[can]))) {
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

/** One request of another app of the studio, in someone's name. */
export const projectsHttp = (
  request: Request,
  options: ProjectsServerOptions,
): Promise<Response> =>
  answerApi(
    request,
    Effect.flatten(HttpRouter.toHttpEffect(Api)).pipe(
      Effect.provideService(ProjectsServer, options),
    ),
    options.telemetry,
  );
