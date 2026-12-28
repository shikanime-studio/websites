// @vitest-environment node
import type { TestAccounts, TestPerson } from "./projects-fixture";
import { Effect, Exit } from "effect";
import * as fc from "fast-check";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  answerInvitation,
  cancelInvitation,
  invite,
  listInvitations,
  listInvited,
} from "./invitations";
import { closedPaths } from "./project-plugin";
import { getProject, listProjects, makeProject } from "./projects";
import { openAccounts } from "./projects-fixture";

vi.setConfig({ testTimeout: 180_000 });

let accounts: TestAccounts;
let host: TestPerson;
let guest: TestPerson;
let other: TestPerson;
let unchecked: TestPerson;

beforeAll(async () => {
  accounts = await openAccounts();
  host = await accounts.newPerson();
  guest = await accounts.newPerson();
  other = await accounts.newPerson();
  unchecked = await accounts.newPerson(false);
}, 60_000);
afterAll(() => accounts.dispose());

const asGuest = ({ id, headers }: TestPerson) => ({ person: id, headers });
const asker = ({ id }: TestPerson) => ({ person: id, app: null });
const run = Effect.runPromise;
const refusal = async (effect: Effect.Effect<unknown, { _tag: string }>) =>
  (await run(Effect.flip(effect)))._tag;

const newProject = (name: string) =>
  run(makeProject(accounts.store, asker(host), { name }));
const inviteAs = (
  person: TestPerson,
  project: string,
  email: string,
  role: "editor" | "viewer" = "editor",
) => invite(accounts.store, asGuest(person), project, { email, role });
const waiting = (person: TestPerson) =>
  run(listInvitations(accounts.store, { person: person.id }));
const answer = (person: TestPerson, id: string, isAccepted = true) =>
  answerInvitation(accounts.store, asGuest(person), id, isAccepted);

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
        role,
        written,
        fc.boolean(),
        async (role, write, isYes) => {
          const project = await newProject("Shared");
          await run(inviteAs(host, project.id, write(guest.email), role));
          expect(await waiting(other)).toEqual([]);
          const [invitation, ...more] = await waiting(guest);
          expect(more).toEqual([]);
          expect(invitation).toMatchObject({ project: "Shared", role });
          const id = invitation?.id ?? "";

          // Knowing its id helps nobody else.
          expect(await refusal(answer(other, id))).toBe("InvitationNotFound");
          await run(answer(guest, id, isYes));
          expect(await refusal(answer(guest, id))).toBe("InvitationNotFound");
          expect(await waiting(guest)).toEqual([]);

          const { people } = await run(
            getProject(accounts.store, asker(host), project.id),
          );
          expect(people.map(({ id, role }) => [id, role])).toEqual([
            [host.id, "owner"],
            ...(isYes ? [[guest.id, role]] : []),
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
          const cancelled = cancelInvitation(
            accounts.store,
            asGuest(person),
            id,
          );
          expect(await refusal(cancelled)).toBe("InvitationNotFound");
        }
        if (isLate) {
          await accounts.query(
            "update project_invitation set expires_at = 1 where id = ?",
            id,
          );
        } else {
          await run(cancelInvitation(accounts.store, asGuest(host), id));
        }
        expect(await waiting(guest)).toEqual([]);
        expect(await refusal(answer(guest, id))).toBe("InvitationNotFound");
      }),
      few,
    );
  });

  it("is made, and seen, by the owner alone", async () => {
    const project = await newProject("Owned");
    await run(inviteAs(host, project.id, guest.email));
    const invited = (person: TestPerson) =>
      run(listInvited(accounts.store, { person: person.id }, project.id));
    const [invitation] = await invited(host);
    expect(invitation?.email).toBe(guest.email);
    expect(await invited(other)).toEqual([]);
    expect(await refusal(inviteAs(other, project.id, other.email))).toBe(
      "ProjectNotFound",
    );
    await run(answer(guest, invitation?.id ?? ""));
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
    await run(answer(guest, invitations[0]?.id ?? "", false));
  });

  it("waits until the address of who signs in was checked", async () => {
    const project = await newProject("Unchecked");
    await run(inviteAs(host, project.id, unchecked.email));
    expect(await waiting(unchecked)).toEqual([]);
    const [{ id } = { id: "" }] = await run(
      listInvited(accounts.store, { person: host.id }, project.id),
    );
    expect(await refusal(answer(unchecked, id))).toBe("InvitationNotFound");
    expect(await run(listProjects(accounts.store, asker(unchecked)))).toEqual(
      [],
    );
  });

  it("is nothing for who is not signed in", async () => {
    const project = await newProject("Signed out");
    const nobody = { person: host.id, headers: new Headers() };
    const what = { email: guest.email, role: "editor" } as const;
    const exit = await Effect.runPromiseExit(
      invite(accounts.store, nobody, project.id, what),
    );
    expect(Exit.isFailure(exit)).toBe(true);
    expect(await waiting(guest)).toEqual([]);
  });
});

describe("the addresses of Better Auth's plugin", () => {
  it("answer nobody, the owner included", async () => {
    expect(closedPaths.length).toBeGreaterThan(10);
    for (const path of closedPaths) {
      for (const method of ["GET", "POST"]) {
        const headers = new Headers(host.headers);
        headers.set("content-type", "application/json");
        const { status } = await accounts.handler(path, {
          method,
          headers,
          ...(method === "POST" && { body: "{}" }),
        });
        expect([path, status]).toEqual([path, 404]);
      }
    }
  });
});
