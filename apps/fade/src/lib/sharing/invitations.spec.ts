// @vitest-environment node
import type { TestDatabase, TestPerson } from "../../testings/projects";
import type { SharingPolicy } from "../policy";
import { Effect } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { usual } from "../../testings/policy";
import { openDatabase } from "../../testings/projects";
import {
  acceptInvitation,
  cancelInvitation,
  declineInvitation,
  invite,
  listInvitations,
  listInvited,
} from "./invitations";
import {
  changeRole,
  getProject,
  listProjects,
  makeProject,
} from "./shared-projects";

vi.setConfig({ testTimeout: 180_000 });

let fade: TestDatabase;
let host: TestPerson;
let guest: TestPerson;
let other: TestPerson;
let unchecked: TestPerson;

beforeAll(async () => {
  fade = await openDatabase();
  host = await fade.newPerson();
  guest = await fade.newPerson();
  other = await fade.newPerson();
  unchecked = await fade.newPerson({ isChecked: false });
}, 60_000);
afterAll(() => fade.dispose());

const run = Effect.runPromise;
const refusal = async (effect: Effect.Effect<unknown, { _tag: string }>) =>
  (await run(Effect.flip(effect)))._tag;

const newProject = (name: string) =>
  run(makeProject(fade.db, host, { name }, usual.sharing));
const inviteAs = (
  person: TestPerson,
  project: string,
  email: string,
  role: "editor" | "viewer" = "editor",
) => invite(fade.db, person, project, { email, role }, usual.sharing);
const waiting = (person: TestPerson) => run(listInvitations(fade.db, person));
const accept = (
  person: TestPerson,
  id: string,
  policy: Partial<SharingPolicy> = {},
) => acceptInvitation(fade.db, person, id, { ...usual.sharing, ...policy });
const decline = (person: TestPerson, id: string) =>
  declineInvitation(fade.db, person, id);
const rolesIn = async (project: string) => {
  const { people } = await run(getProject(fade.db, host, project));
  return people.map(({ id, role }) => [id, role]);
};

const role = fc.constantFrom("editor" as const, "viewer" as const);
const few = { numRuns: 10 };
/** The same address, as people write it. */
const written = fc.constantFrom(
  (email: string) => email,
  (email: string) => email.toUpperCase(),
);

describe("an invitation to a project", () => {
  it("lets in who it is for, with the role it says, and once", async () => {
    await fc.assert(
      fc.asyncProperty(
        ...[role, written, fc.boolean()],
        async (role, write, isYes) => {
          const project = await newProject("Shared");
          await run(inviteAs(host, project.id, write(guest.email), role));
          expect(await waiting(other)).toEqual([]);
          const [invitation, ...more] = await waiting(guest);
          expect(more).toEqual([]);
          expect(invitation).toMatchObject({
            ...{ project: "Shared", role, inviter: host.name },
          });
          const id = invitation?.id ?? "";
          const answer = isYes ? accept : decline;

          // Knowing its id helps nobody else.
          expect(await refusal(answer(other, id))).toBe("InvitationNotFound");
          await run(answer(guest, id));
          expect(await refusal(answer(guest, id))).toBe("InvitationNotFound");
          expect(await waiting(guest)).toEqual([]);
          expect(await rolesIn(project.id)).toEqual([
            [host.person, "owner"],
            ...(isYes ? [[guest.person, role]] : []),
          ]);
        },
      ),
      few,
    );
  });

  it("counts for nothing when it was taken back, or left too long", async () => {
    await fc.assert(
      fc.asyncProperty(fc.boolean(), async (isLate) => {
        const project = await newProject("Closed");
        await run(inviteAs(host, project.id, guest.email));
        const [{ id } = { id: "" }] = await waiting(guest);
        // Who is invited can't take it back, and neither can a stranger.
        for (const person of [guest, other]) {
          expect(await refusal(cancelInvitation(fade.db, person, id))).toBe(
            "InvitationNotFound",
          );
        }
        if (isLate) {
          await fade.query(
            "update project_invitation set expires_at = 1 where id = ?",
            id,
          );
        } else {
          await run(cancelInvitation(fade.db, host, id));
        }
        expect(await waiting(guest)).toEqual([]);
        expect(await refusal(accept(guest, id))).toBe("InvitationNotFound");
        expect(await rolesIn(project.id)).toEqual([[host.person, "owner"]]);
      }),
      few,
    );
  });

  it("is made, and seen, by the owner alone", async () => {
    const project = await newProject("Owned");
    await run(inviteAs(host, project.id, guest.email));
    const invited = (person: TestPerson) =>
      run(listInvited(fade.db, person, project.id));
    const [invitation] = await invited(host);
    expect(invitation?.email).toBe(guest.email);
    expect(await invited(other)).toEqual([]);
    expect(await refusal(inviteAs(other, project.id, other.email))).toBe(
      "ProjectNotFound",
    );
    await run(accept(guest, invitation?.id ?? ""));
    expect(await refusal(inviteAs(guest, project.id, other.email))).toBe(
      "NotAllowedInProject",
    );
    expect(await refusal(inviteAs(host, project.id, guest.email))).toBe(
      "AlreadyInProject",
    );
  });

  it("again takes the place of the first", async () => {
    const project = await newProject("Twice");
    await run(inviteAs(host, project.id, guest.email, "editor"));
    await run(inviteAs(host, project.id, guest.email, "viewer"));
    const invitations = await waiting(guest);
    expect(invitations.map(({ role }) => role)).toEqual(["viewer"]);
    await run(decline(guest, invitations[0]?.id ?? ""));
  });

  it("waits until the address of who signs in was checked", async () => {
    const project = await newProject("Unchecked");
    await run(inviteAs(host, project.id, unchecked.email));
    expect(await waiting(unchecked)).toEqual([]);
    const [{ id } = { id: "" }] = await run(
      listInvited(fade.db, host, project.id),
    );
    expect(await refusal(accept(unchecked, id))).toBe("InvitationNotFound");
    expect(await run(listProjects(fade.db, unchecked))).toEqual([]);
  });

  it("still waits when the project is full", async () => {
    const sizes = fc.integer({ min: 2, max: 200 });
    await fc.assert(
      fc.asyncProperty(sizes, async (mostPeople) => {
        const project = await newProject("Full");
        await fade.query(
          `with recursive seat(n) as
            (select 2 union all select n + 1 from seat where n < ?)
           insert into project_member
            select ?, 'seat-' || n, 'Seat', null, 'viewer', 0 from seat`,
          ...[mostPeople, project.id],
        );
        await run(inviteAs(host, project.id, guest.email));
        const [{ id } = { id: "" }] = await waiting(guest);
        expect(await refusal(accept(guest, id, { mostPeople }))).toBe(
          "TooMany",
        );
        expect(await waiting(guest)).toHaveLength(1);
        // One seat more is enough.
        await run(accept(guest, id, { mostPeople: mostPeople + 1 }));
        expect(await waiting(guest)).toEqual([]);
      }),
      { numRuns: 10 },
    );
  });
});

describe("a role in a project", () => {
  it("is changed by its owner, for who is in it and never the owner", async () => {
    await fc.assert(
      fc.asyncProperty(role, role, async (before, after) => {
        const { id: project } = await newProject("Roles");
        const change = (asker: TestPerson, { person }: TestPerson) =>
          changeRole(fade.db, asker, project, person, after);
        expect(await refusal(change(host, guest))).toBe("PersonNotFound");
        await run(inviteAs(host, project, guest.email, before));
        const [{ id } = { id: "" }] = await waiting(guest);
        await run(accept(guest, id));
        expect(await refusal(change(guest, guest))).toBe("NotAllowedInProject");
        expect(await refusal(change(other, guest))).toBe("ProjectNotFound");
        expect(await refusal(change(host, host))).toBe("NotAllowedInProject");
        await run(change(host, guest));
        expect(await rolesIn(project)).toEqual([
          [host.person, "owner"],
          [guest.person, after],
        ]);
      }),
      few,
    );
  });
});
