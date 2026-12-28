import {
  projectAccess,
  projectRoles,
} from "@shikanime-studio/app/access/project-roles";
import { organization } from "better-auth/plugins";

/** The most people in one project. */
export const MaxPeople = 100;
/** The most projects that someone is in. */
export const MaxProjects = 500;
const InvitationSeconds = 14 * 24 * 60 * 60;

/**
 * Better Auth's organizations are the projects that the apps share: it keeps
 * them, their people and roles, and invites people by their address.
 */
export const projectPlugin = () =>
  organization({
    ac: projectAccess,
    roles: projectRoles,
    creatorRole: "owner",
    membershipLimit: MaxPeople,
    organizationLimit: MaxProjects,
    invitationExpiresIn: InvitationSeconds,
    cancelPendingInvitationsOnReInvite: true,
    // An address that nobody checked could be anyone's.
    requireEmailVerificationOnInvitation: true,
    // Whoever makes one may choose its id, which the plugin takes as the slug.
    organizationHooks: {
      beforeCreateOrganization: ({ organization }) =>
        Promise.resolve({ data: { ...organization, id: organization.slug } }),
    },
    schema: {
      organization: {
        modelName: "project",
        additionalFields: { madeWith: { type: "string", required: false } },
      },
      member: {
        modelName: "projectMember",
        fields: { organizationId: "projectId" },
      },
      invitation: {
        modelName: "projectInvitation",
        fields: { organizationId: "projectId" },
      },
    },
  });

/**
 * The plugin's own addresses, closed. They tell people in a project each
 * other's email address, and take roles that a project does not have. Accounts
 * calls the plugin from its server instead.
 */
export const closedPaths: string[] = Object.values(
  projectPlugin().endpoints,
).flatMap(({ path }) => (path === undefined ? [] : [path]));
