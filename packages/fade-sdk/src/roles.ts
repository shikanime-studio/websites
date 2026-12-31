import { createAccessControl } from "better-auth/plugins/access";
import { Schema } from "effect";

/** What people may do in a project. Its pages and its server ask it here. */

export const projectAccess = createAccessControl({
  // The first three are what Better Auth asks for by itself.
  organization: ["update", "delete"],
  member: ["create", "update", "delete"],
  invitation: ["create", "cancel"],
  /** With their stars and edits. */
  photo: ["look", "edit"],
});

export const projectRoles = {
  /** Who made it. There is always one, and never a second. */
  owner: projectAccess.newRole({
    organization: ["update", "delete"],
    member: ["create", "update", "delete"],
    invitation: ["create", "cancel"],
    photo: ["look", "edit"],
  }),
  /** Can edit: all that is done to the photos, but not who is in it. */
  editor: projectAccess.newRole({ photo: ["look", "edit"] }),
  /** Can look. */
  viewer: projectAccess.newRole({ photo: ["look"] }),
};

/** The roles that can be given to someone. */
export const GivenRoleSchema = Schema.Literals(["editor", "viewer"]);
export type GivenRole = typeof GivenRoleSchema.Type;

export const ProjectRoleSchema = Schema.Literals(["owner", "editor", "viewer"]);
export type ProjectRole = typeof ProjectRoleSchema.Type;

export type ProjectAction = Parameters<
  (typeof projectRoles)["owner"]["authorize"]
>[0];

export const mayInProject = (
  role: ProjectRole,
  action: ProjectAction,
): boolean => projectRoles[role].authorize(action).success;

/** Who may do this, to ask a database in the same statement. */
export const rolesThatMay = (action: ProjectAction): ProjectRole[] =>
  ProjectRoleSchema.literals.filter((role) => mayInProject(role, action));
