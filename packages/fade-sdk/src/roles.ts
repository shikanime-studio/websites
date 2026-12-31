import { createAccessControl } from "better-auth/plugins/access";
import { Schema } from "effect";

/**
 * What people may do in a project that the apps of the studio share. Fade
 * keeps who has which role, and the app where something is done checks it here.
 */

export const projectAccess = createAccessControl({
  // The first three are what Better Auth asks for by itself.
  organization: ["update", "delete"],
  member: ["create", "update", "delete"],
  invitation: ["create", "cancel"],
  /** The photos of a project in Fade, with their stars and edits. */
  photo: ["edit"],
  /**
   * The folder of a project in Transfert. `change` is for what others added:
   * everyone may change their own.
   */
  file: ["read", "add", "change"],
});

export const projectRoles = {
  /** Who made it. There is always one, and never a second. */
  owner: projectAccess.newRole({
    organization: ["update", "delete"],
    member: ["create", "update", "delete"],
    invitation: ["create", "cancel"],
    photo: ["edit"],
    file: ["read", "add", "change"],
  }),
  /** Can edit: all that is done to the photos, but not who is in it. */
  editor: projectAccess.newRole({
    photo: ["edit"],
    file: ["read", "add"],
  }),
  /** Can look. */
  viewer: projectAccess.newRole({ file: ["read"] }),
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
