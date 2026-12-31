import { Schema } from "effect";
import { ProjectRoleSchema } from "./roles";

/**
 * Projects, which the apps of the studio share: a name, its people, and what
 * each of them may do. What a project is about, and its files, belong to the
 * apps, which know it by its id.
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
) {}

/** They are in the project, but their role does not allow this. */
export class NotAllowedInProject extends Schema.TaggedError<NotAllowedInProject>()(
  "NotAllowedInProject",
  {},
) {}

/** Not in the project, or someone who does not use the app that asks. */
export class PersonNotFound extends Schema.TaggedError<PersonNotFound>()(
  "PersonNotFound",
  {},
) {}

/** As many projects, or people in one, as there can be. */
export class TooMany extends Schema.TaggedError<TooMany>()("TooMany", {}) {}

/** What a page needs to ask Boites for the files of a project itself. */
export const ProjectFilesSchema = Schema.Struct({
  /** For the files of this project and nothing else. */
  token: Schema.NonEmptyString,
  /** For how much longer, in milliseconds. */
  lasts: Schema.Finite,
});

/** Its owner did not let Fade keep files in Boites, or not any more. */
export class FilesNotAllowed extends Schema.TaggedError<FilesNotAllowed>()(
  "FilesNotAllowed",
  {},
) {}

/** Its owner has no room for files in Boites. */
export class NoRoomForFiles extends Schema.TaggedError<NoRoomForFiles>()(
  "NoRoomForFiles",
  {},
) {}

/** Accounts or Boites did not answer. Why is in the logs of the server. */
export class FilesAway extends Schema.TaggedError<FilesAway>()(
  "FilesAway",
  {},
) {}
