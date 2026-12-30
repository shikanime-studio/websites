import type { Caller } from "@shikanime-studio/sdk/caller";
import type { Project } from "./project";
import type { ProjectRelease } from "./releases";
import { AppAway, askApp } from "@shikanime-studio/sdk/ask";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { Context, Effect, Layer, Schema } from "effect";
import { Rpc, RpcGroup, RpcMiddleware } from "effect/rpc";
import {
  NewProjectSchema,
  NotAllowedInProject,
  PersonNotFound,
  ProjectId,
  ProjectName,
  ProjectNotFound,
  ProjectPersonSchema,
  ProjectSchema,
  ProjectWithPeopleSchema,
  TooMany,
} from "./project";
import { ProjectReleaseSchema } from "./releases";
import { GivenRoleSchema } from "./roles";

/**
 * The projects that people share in Fade, for the other apps. Fade keeps their
 * name, their people and what each of them may do. The files and everything
 * else about a project belong to the apps, which know it by its id.
 *
 * With `fade.projects.read` an app sees all projects of someone. With
 * `fade.projects.make` it makes them, and sees and changes only those that it
 * made itself.
 */

/** Who asks, with which app, and what they let it do. */
export class ProjectCaller extends Context.Service<
  ProjectCaller,
  Caller & { readonly can: "read" | "make" }
>()("@shikanime-studio/fade-sdk/ProjectCaller") {}

/** Refuses an app that nobody allowed to see or make projects. */
export class ProjectAccess extends RpcMiddleware.Service<
  ProjectAccess,
  { provides: ProjectCaller }
>()("@shikanime-studio/fade-sdk/ProjectAccess", { error: NotAuthorized }) {}

/** Where Fade answers the calls below. */
export const projectsPath = "/rpc/projects";

const inProject = { project: ProjectId };
/** Of who may read, and not make. */
const Change = [NotAuthorized, ProjectNotFound, NotAllowedInProject] as const;

/**
 * Someone to put in a project. They may never have opened Fade, so the app
 * says what they are called.
 */
export const NewPersonSchema = Schema.Struct({
  ...ProjectPersonSchema.fields,
  name: Schema.NonEmptyString.check(Schema.isMaxLength(200)),
  role: GivenRoleSchema,
});
export type NewPerson = typeof NewPersonSchema.Type;

export class ProjectRpcs extends RpcGroup.make(
  Rpc.make("list", { success: Schema.Array(ProjectSchema) }),
  Rpc.make("get", {
    payload: inProject,
    success: ProjectWithPeopleSchema,
    error: ProjectNotFound,
  }),
  /** What was sent of its photos and can still be had, the latest first. */
  Rpc.make("releases", {
    payload: inProject,
    success: Schema.Array(ProjectReleaseSchema),
    error: ProjectNotFound,
  }),
  Rpc.make("make", {
    payload: NewProjectSchema,
    success: ProjectSchema,
    error: Schema.Union([NotAuthorized, NotAllowedInProject, TooMany]),
  }),
  Rpc.make("rename", {
    payload: { ...inProject, name: ProjectName },
    error: Schema.Union(Change),
  }),
  /** For everyone in it. */
  Rpc.make("remove", { payload: inProject, error: Schema.Union(Change) }),
  /** Puts someone in the project, or gives them another role. */
  Rpc.make("putPerson", {
    payload: { ...inProject, person: NewPersonSchema },
    error: Schema.Union([...Change, TooMany]),
  }),
  /** The owner can do it for anyone else, and everyone else for themselves. */
  Rpc.make("removePerson", {
    payload: { ...inProject, person: ProjectPersonSchema.fields.id },
    error: Schema.Union([...Change, PersonNotFound]),
  }),
).middleware(ProjectAccess) {}

/** Who asks, by the token that Accounts gave for it. */
interface Asking {
  readonly token: string;
}

/** The projects of someone, for an app that they allowed to see them. */
export class Projects extends Context.Service<
  Projects,
  {
    readonly list: (
      asked: Asking,
    ) => Effect.Effect<readonly Project[], NotAuthorized | AppAway>;
    /** Doing it again with the same id makes no second one. */
    readonly make: (
      asked: Asking & { readonly id: string; readonly name: string },
    ) => Effect.Effect<
      Project,
      NotAuthorized | NotAllowedInProject | TooMany | AppAway
    >;
    /** What was sent from it and can still be had, the latest first. */
    readonly releases: (
      asked: Asking & { readonly project: string },
    ) => Effect.Effect<
      readonly ProjectRelease[],
      NotAuthorized | ProjectNotFound | AppAway
    >;
  }
>()("@shikanime-studio/fade-sdk/Projects") {}

const away = (cause: unknown) => Effect.fail(new AppAway({ cause }));

/** Asks Fade, which is at `site`. */
export const layer = ({ site }: { readonly site: string }) => {
  const url = `${site}${projectsPath}`;
  return Layer.succeed(Projects, {
    list: Effect.fn("Projects.list")(({ token }) =>
      askApp(ProjectRpcs, { url, token, within: "10 seconds" }, (fade) =>
        fade.list(),
      ).pipe(Effect.catchTag("RpcClientError", away)),
    ),
    make: Effect.fn("Projects.make")(({ token, ...project }) =>
      askApp(ProjectRpcs, { url, token, within: "5 seconds" }, (fade) =>
        fade.make(project),
      ).pipe(Effect.catchTag("RpcClientError", away)),
    ),
    releases: Effect.fn("Projects.releases")(({ token, project }) =>
      askApp(ProjectRpcs, { url, token, within: "5 seconds" }, (fade) =>
        fade.releases({ project }),
      ).pipe(Effect.catchTag("RpcClientError", away)),
    ),
  });
};
