import type { Caller } from "./caller";
import { Context, Schema } from "effect";
import { Rpc, RpcGroup, RpcMiddleware } from "effect/rpc";
import { NotAuthorized } from "./not-authorized";
import { ProjectReleaseSchema } from "./project-releases";
import { GivenRoleSchema } from "./project-roles";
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
} from "./projects";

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
>()("@shikanime-studio/sdk/ProjectCaller") {}

/** Refuses an app that nobody allowed to see or make projects. */
export class ProjectAccess extends RpcMiddleware.Service<
  ProjectAccess,
  { provides: ProjectCaller }
>()("@shikanime-studio/sdk/ProjectAccess", { error: NotAuthorized }) {}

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
