import type { Caller } from "@shikanime-studio/sdk/caller";
import type { Database } from "./shared-projects";
import {
  ProjectAccess,
  ProjectCaller,
  ProjectRpcs,
} from "@shikanime-studio/fade-sdk/projects";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { Context, Effect, Layer } from "effect";
import { listReleases } from "./project-releases";
import {
  deleteProject,
  getProject,
  listProjects,
  makeProject,
  putPerson,
  removePerson,
  renameProject,
} from "./shared-projects";

type FindCaller = (headers: Headers) => Promise<Caller | null>;

/** What someone is called, and their picture. */
export interface Profile {
  readonly name: string;
  readonly image: string | null;
}

export interface ProjectsServerOptions {
  readonly db: Database;
  /** Which app asks and for whom, with each of the two permissions. */
  readonly callers: { readonly read: FindCaller; readonly make: FindCaller };
  /** What Accounts says of who asks, or null when it says nothing. */
  readonly profileOf: (caller: Caller) => Promise<Profile | null>;
}

class ProjectsServer extends Context.Service<
  ProjectsServer,
  ProjectsServerOptions
>()("@shikanime-studio/fade/ProjectsServer") {}

const Access = Layer.effect(
  ProjectAccess,
  Effect.map(
    ProjectsServer,
    ({ callers }) =>
      (answer, { headers }) =>
        Effect.gen(function* () {
          const asked = new Headers(headers);
          for (const can of ["make", "read"] as const) {
            const caller = yield* Effect.promise(() => callers[can](asked));
            if (!caller) continue;
            return yield* Effect.provideService(answer, ProjectCaller, {
              ...caller,
              can,
            });
          }
          return yield* new NotAuthorized();
        }),
  ),
);

/** To look: at every project, or only at those that the app made. */
const looking = Effect.map(ProjectCaller, ({ subject, app, can }) => ({
  person: subject,
  app: can === "read" ? null : app,
}));

/** To change something, which seeing projects does not allow. */
const making = Effect.gen(function* () {
  const { subject, app, can } = yield* ProjectCaller;
  if (can !== "make") return yield* new NotAuthorized();
  return { person: subject, app };
});

/** To make one, which takes a name for its owner. */
const named = Effect.gen(function* () {
  const asker = yield* making;
  const { profileOf } = yield* ProjectsServer;
  const caller = yield* ProjectCaller;
  const profile = yield* Effect.promise(() => profileOf(caller));
  if (!profile) return yield* new NotAuthorized();
  return { ...asker, ...profile };
});

const database = Effect.map(ProjectsServer, ({ db }) => db);

const Handlers = ProjectRpcs.toLayer({
  list: () =>
    Effect.gen(function* () {
      return yield* listProjects(yield* database, yield* looking);
    }),
  get: ({ project }) =>
    Effect.gen(function* () {
      return yield* getProject(yield* database, yield* looking, project);
    }),
  releases: ({ project }) =>
    Effect.gen(function* () {
      return yield* listReleases(yield* database, yield* looking, project);
    }),
  make: (made) =>
    Effect.gen(function* () {
      return yield* makeProject(yield* database, yield* named, made);
    }),
  rename: ({ project, name }) =>
    Effect.gen(function* () {
      yield* renameProject(yield* database, yield* making, project, name);
    }),
  remove: ({ project }) =>
    Effect.gen(function* () {
      yield* deleteProject(yield* database, yield* making, project);
    }),
  putPerson: ({ project, person }) =>
    Effect.gen(function* () {
      yield* putPerson(yield* database, yield* making, project, person);
    }),
  removePerson: ({ project, person }) =>
    Effect.gen(function* () {
      yield* removePerson(yield* database, yield* making, project, person);
    }),
});

/** One call of another app of the studio, in someone's name. */
export const answerProjects = (
  request: Request,
  options: ProjectsServerOptions,
): Promise<Response> =>
  answerRpc(
    ProjectRpcs,
    Layer.merge(Handlers, Access).pipe(
      Layer.provideMerge(Layer.succeed(ProjectsServer, options)),
    ),
    request,
  );
