import type {
  Role as RoleName,
  StudioRight,
} from "@shikanime-studio/accounts-sdk/role";
import { RoleSchema as Role } from "@shikanime-studio/accounts-sdk/role";
import { createAccessControl } from "better-auth/plugins/access";
import { Schema } from "effect";

/** Everything that only some people may do, in Accounts and in Support. */
const rights = {
  user: ["list", "get", "set-role"],
  // `oversee` reaches the studio's own apps, and those of everyone else.
  app: ["create", "list", "read", "rotate", "switch", "oversee"],
  // Read, answer and close what people write to Support.
  ticket: ["treat"],
} as const;

export const access = createAccessControl(rights);

const ownApps = ["create", "list", "read", "rotate", "switch"] as const;

/**
 * What each role may do. It says nothing of what people make in the apps, which
 * stays theirs, whoever is an admin here.
 */
export const roles = {
  user: access.newRole({ user: [], app: [], ticket: [] }),
  support: access.newRole({ user: [], app: [], ticket: ["treat"] }),
  developer: access.newRole({ user: [], app: [...ownApps], ticket: [] }),
  admin: access.newRole({
    user: [...rights.user],
    app: [...ownApps, "oversee"],
    ticket: ["treat"],
  }),
} satisfies Record<RoleName, unknown>;

export { Role };
export type { RoleName };

const isRole = Schema.is(Role);

/** The role kept for someone. What can't be read gives no right at all. */
export const roleOf = (kept: unknown): RoleName =>
  isRole(kept) ? kept : "user";

type Rights = typeof rights;

/** Whether a role allows an action. One that is not listed is refused. */
export const may = (
  role: RoleName,
  thing: keyof Rights,
  action: string,
): boolean => roles[role].authorize({ [thing]: [action] }).success;

/** The same, for a right that another app asks about. */
export const holds = (role: RoleName, right: StudioRight): boolean => {
  switch (right) {
    case "ticket:treat":
      return may(role, "ticket", "treat");
  }
};

/** Who the studio's own apps belong to, whichever admin registered them. */
export const STUDIO = "studio";
