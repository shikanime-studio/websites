import { Schema } from "effect";

/**
 * Projects were in Accounts before they were in Fade. This is what the script
 * `scripts/move-projects.mjs` reads there, what it writes here, and how it
 * tells that everything arrived. It goes away with the old tables.
 */

const Text = Schema.String;
const Role = Schema.Literals(["owner", "editor", "viewer"]);

export const Project = Schema.Struct({
  id: Text,
  name: Text,
  made_with: Schema.NullOr(Text),
  created_at: Schema.Int,
});

export const Member = Schema.Struct({
  project_id: Text,
  person_id: Text,
  name: Text,
  image: Schema.NullOr(Text),
  role: Role,
  joined_at: Schema.Int,
});

/** `invited_by` is an id of Accounts there, and of Fade's own `user` here. */
export const Invitation = Schema.Struct({
  id: Text,
  project_id: Text,
  email: Text,
  role: Schema.Literals(["editor", "viewer"]),
  invited_by: Text,
  created_at: Schema.Int,
  expires_at: Schema.Int,
});

/** Someone who opened Fade: their id in Accounts, and their id here. */
export const Known = Schema.Struct({ person_id: Text, user_id: Text });

/** A project that something of another app names. */
export const Named = Schema.Struct({ project_id: Text });

export interface Projects {
  readonly projects: readonly (typeof Project.Type)[];
  readonly members: readonly (typeof Member.Type)[];
  readonly invitations: readonly (typeof Invitation.Type)[];
}

/** What to ask Accounts. An invitation that is over has nothing to move. */
export const fromAccounts = {
  projects: "select id, name, made_with, created_at from project",
  members: `select m.project_id, m.user_id as person_id, u.name, u.image,
    m.role, m.created_at as joined_at
    from project_member m inner join user u on u.id = m.user_id`,
  invitations: `select id, project_id, lower(email) as email, role,
    inviter_id as invited_by, created_at, expires_at from project_invitation
    where status = 'pending' and expires_at > unixepoch()`,
};

/** What to ask Fade, for the same three and for who it knows. */
export const fromFade = {
  projects: "select id, name, made_with, created_at from project",
  members: `select project_id, person_id, name, image, role, joined_at
    from project_member`,
  invitations: `select id, project_id, email, role, invited_by, created_at,
    expires_at from project_invitation`,
  known: `select account_id as person_id, user_id from account
    where provider_id = 'accounts'`,
};

/** What to ask the apps that keep files for a project, which name it by id. */
export const fromTransfert = `select project as project_id from drive_entry
  where project is not null
  union select project from drive_upload where project is not null
  union select project from drive_home where project is not null`;
export const fromSorties = "select project_id from sortie_project";

/**
 * The same projects as Fade will hold them. An invitation is in the name of a
 * user of Fade: one from someone who never opened it is left behind, and has
 * to be sent again. Of two to the same address, the one that lasts goes.
 */
export function forFade(
  { projects, members, invitations }: Projects,
  known: readonly (typeof Known.Type)[],
) {
  const userOf = new Map(known.map((one) => [one.person_id, one.user_id]));
  const addresses = new Set<string>();
  const moved: (typeof Invitation.Type)[] = [];
  const left: string[] = [];
  const lasting = [...invitations].sort((a, b) => b.expires_at - a.expires_at);
  for (const invitation of lasting) {
    const invited_by = userOf.get(invitation.invited_by);
    const address = JSON.stringify([invitation.project_id, invitation.email]);
    if (invited_by === undefined || addresses.has(address)) {
      left.push(invitation.id);
      continue;
    }
    addresses.add(address);
    moved.push({ ...invitation, invited_by });
  }
  return { projects, members, invitations: moved, left };
}

const literal = (value: string | number | null) =>
  typeof value === "string"
    ? `'${value.replaceAll("'", "''")}'`
    : String(value);

const insert = (
  table: string,
  row: Readonly<Record<string, string | number | null>>,
) =>
  `insert into ${table} (${Object.keys(row).join(", ")})
values (${Object.values(row).map(literal).join(", ")})
on conflict do nothing;`;

/** Writes them, and leaves alone what is there: it can be run again. */
export const statementsFor = ({ projects, members, invitations }: Projects) => [
  ...projects.map((row) => insert("project", row)),
  ...members.map((row) => insert("project_member", row)),
  ...invitations.map((row) => insert("project_invitation", row)),
];

const rowsOf = ({ projects, members, invitations }: Projects) =>
  new Map<string, object>([
    ...projects.map((row) => [`project ${row.id}`, row] as const),
    ...members.map(
      (row) => [`person ${row.person_id} of ${row.project_id}`, row] as const,
    ),
    ...invitations.map((row) => [`invitation ${row.id}`, row] as const),
  ]);

const same = (a: object, b: object | undefined) => {
  const sorted = (row: object) =>
    JSON.stringify(Object.entries(row).sort(([x], [y]) => (x < y ? -1 : 1)));
  return b !== undefined && sorted(a) === sorted(b);
};

/** What did not arrive as it was. Ids only: names and addresses are private. */
export function missingIn(there: Projects, expected: Projects): string[] {
  const rows = rowsOf(there);
  return [...rowsOf(expected)]
    .filter(([key, row]) => !same(row, rows.get(key)))
    .map(([key]) => key);
}

/** The projects that files belong to, and that are nowhere. */
export const withoutProject = (
  named: readonly (typeof Named.Type)[],
  { projects }: Pick<Projects, "projects">,
): string[] => {
  const ids = new Set(projects.map(({ id }) => id));
  return [...new Set(named.map(({ project_id }) => project_id))].filter(
    (id) => !ids.has(id),
  );
};
