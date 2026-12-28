import { Context, Schema } from "effect";
import {
  HttpApi,
  HttpApiEndpoint,
  HttpApiGroup,
  HttpApiMiddleware,
} from "effect/http-api";
import { NotAuthorized } from "./not-authorized";
import { GivenRoleSchema, ProjectRoleSchema } from "./project-roles";

/**
 * Projects, which the apps of the studio share: a name, its people, and what
 * each of them may do. Accounts keeps them. What a project is about, and its
 * files, belong to the apps, which know it by its id.
 *
 * With `accounts.projects.read` an app sees all projects of someone. With
 * `accounts.projects.make` it makes them, and sees and changes only those that
 * it made itself.
 */

/** Everyone is known by their id in Accounts, the `accountId` of an app. */
const PersonId = Schema.String.check(Schema.isMinLength(1));

export const ProjectId = Schema.String.check(
  Schema.isPattern(/^[\w-]{1,64}$/, { message: "Expected a project" }),
);

export const ProjectName = Schema.String.check(
  Schema.isPattern(/\S/, { message: "Expected a name" }),
  Schema.isMaxLength(200),
);

export const ProjectSchema = Schema.Struct({
  id: ProjectId,
  name: Schema.String,
  /** What the person who asks may do in it. */
  role: ProjectRoleSchema,
  owner: Schema.Struct({ id: PersonId, name: Schema.String }),
});
export type Project = typeof ProjectSchema.Type;

/** Without their address: the others may not know it. */
export const ProjectPersonSchema = Schema.Struct({
  id: PersonId,
  name: Schema.String,
  image: Schema.NullOr(Schema.String),
  role: ProjectRoleSchema,
});
export type ProjectPerson = typeof ProjectPersonSchema.Type;

export const ProjectWithPeopleSchema = Schema.Struct({
  ...ProjectSchema.fields,
  people: Schema.Array(ProjectPersonSchema),
});
export type ProjectWithPeople = typeof ProjectWithPeopleSchema.Type;

/**
 * With an id of its own choice an app can ask again when no answer came, and
 * still makes one project.
 */
export const NewProjectSchema = Schema.Struct({
  id: Schema.optional(Schema.String.check(Schema.isUUID())),
  name: ProjectName,
});
export type NewProject = typeof NewProjectSchema.Type;

/** There is none, or the person who asks is not in it. */
export class ProjectNotFound extends Schema.TaggedError<ProjectNotFound>()(
  "ProjectNotFound",
  {},
  { httpApiStatus: 404 },
) {}

/** They are in the project, but their role does not allow this. */
export class NotAllowedInProject extends Schema.TaggedError<NotAllowedInProject>()(
  "NotAllowedInProject",
  {},
  { httpApiStatus: 403 },
) {}

/** Not in the project, or someone who does not use the app that asks. */
export class PersonNotFound extends Schema.TaggedError<PersonNotFound>()(
  "PersonNotFound",
  {},
  { httpApiStatus: 404 },
) {}

/** As many projects, or people in one, as there can be. */
export class TooMany extends Schema.TaggedError<TooMany>()(
  "TooMany",
  {},
  { httpApiStatus: 409 },
) {}

/** Who asks, with which app, and whether it may make projects. */
export class ProjectsCaller extends Context.Service<
  ProjectsCaller,
  {
    readonly person: string;
    readonly app: string;
    readonly can: "read" | "make";
  }
>()("@shikanime-studio/app/ProjectsCaller") {}

/** Refuses an app that nobody allowed to see or make projects. */
export class ProjectsAccess extends HttpApiMiddleware.Service<
  ProjectsAccess,
  { provides: ProjectsCaller }
>()("@shikanime-studio/app/ProjectsAccess", { error: NotAuthorized }) {}

const byProject = { project: ProjectId };
const byPerson = { ...byProject, person: PersonId };

export class ProjectsGroup extends HttpApiGroup.make("projects", {
  topLevel: true,
})
  .add(
    HttpApiEndpoint.get("list", "/projects", {
      success: Schema.Array(ProjectSchema),
    }),
    HttpApiEndpoint.post("make", "/projects", {
      payload: NewProjectSchema,
      success: ProjectSchema,
      error: [NotAuthorized, NotAllowedInProject, TooMany],
    }),
    HttpApiEndpoint.get("get", "/projects/:project", {
      params: byProject,
      success: ProjectWithPeopleSchema,
      error: ProjectNotFound,
    }),
    HttpApiEndpoint.patch("rename", "/projects/:project", {
      params: byProject,
      payload: Schema.Struct({ name: ProjectName }),
      error: [NotAuthorized, ProjectNotFound, NotAllowedInProject],
    }),
    /** For everyone in it. */
    HttpApiEndpoint.delete("remove", "/projects/:project", {
      params: byProject,
      error: [NotAuthorized, ProjectNotFound, NotAllowedInProject],
    }),
    /** Puts someone in the project, or gives them another role. */
    HttpApiEndpoint.put("setRole", "/projects/:project/people/:person", {
      params: byPerson,
      payload: Schema.Struct({ role: GivenRoleSchema }),
      error: [
        NotAuthorized,
        ProjectNotFound,
        NotAllowedInProject,
        PersonNotFound,
        TooMany,
      ],
    }),
    /** The owner can do it for anyone else, and everyone else for themselves. */
    HttpApiEndpoint.delete(
      "removePerson",
      "/projects/:project/people/:person",
      {
        params: byPerson,
        error: [
          NotAuthorized,
          ProjectNotFound,
          NotAllowedInProject,
          PersonNotFound,
        ],
      },
    ),
  )
  .middleware(ProjectsAccess) {}

export class ProjectsApi extends HttpApi.make("projects")
  .add(ProjectsGroup)
  .prefix("/api") {}
