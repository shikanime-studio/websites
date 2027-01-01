import type { BrowserContext } from "@playwright/test";
import type { GivenRole, ProjectRole } from "@shikanime-studio/fade-sdk/roles";
import type { OpenedModule } from "@shikanime-studio/fade-sdk/shared-module";
import { Buffer } from "node:buffer";
import {
  AlreadyInProject,
  FadeRpcs,
  InvitationNotFound,
} from "@shikanime-studio/fade-sdk/contract";
import {
  NotAllowedInProject,
  PersonNotFound,
  ProjectNotFound,
} from "@shikanime-studio/fade-sdk/project";
import { SharedModuleNotFound } from "@shikanime-studio/fade-sdk/shared-module";
import { answerCall } from "@shikanime-studio/foundation/testings/calls";
import {
  CurrentUser,
  SignedIn,
  Visited,
  Visitor,
} from "@shikanime-studio/sdk/session";
import { Effect, Layer } from "effect";

/**
 * The server of Fade, as far as projects and their people go, for stories in
 * which the files of a project are the test's too. The real one is held to its
 * own tests.
 */

export interface FakePerson {
  readonly id: string;
  readonly name: string;
  readonly email: string;
}

interface Project {
  readonly id: string;
  name: string;
  readonly roles: Map<string, ProjectRole>;
}

interface Invitation {
  readonly id: string;
  readonly project: string;
  readonly email: string;
  readonly role: GivenRole;
  readonly inviter: string;
}

const unasked = () => Effect.die("Fade does not ask for this");

const Calls = /\/rpc\/?$/;

export class FakeStudio {
  readonly projects = new Map<string, Project>();
  /** What is behind the links that people gave each other. */
  readonly linked = new Map<string, OpenedModule>();
  readonly #people = new Map<string, FakePerson>();
  #invitations: readonly Invitation[] = [];
  #count = 0;

  /** From now on, this person is signed in there. */
  async signIn(context: BrowserContext, person: FakePerson) {
    this.#people.set(person.id, person);
    await context.route("**/api/auth/get-session", (route) =>
      route.fulfill({
        json: {
          session: { id: "s", userId: person.id, expiresAt: "2999-01-01" },
          user: { ...person, image: null },
        },
      }),
    );
    await context.route(Calls, async (route) => {
      const request = route.request();
      if (new URL(request.url()).port === "3108") return route.fallback();
      const asked = new Request(request.url(), {
        method: request.method(),
        headers: request.headers(),
        body: new Uint8Array(request.postDataBuffer() ?? []),
      });
      const answer = await answerCall(FadeRpcs, this.#answers(person), asked);
      return route.fulfill({
        status: answer.status,
        headers: Object.fromEntries(answer.headers),
        body: Buffer.from(await answer.arrayBuffer()),
      });
    });
  }

  /** This person answered the invitation of someone in the only project. */
  join(person: FakePerson, role: GivenRole) {
    this.#people.set(person.id, person);
    for (const { roles } of this.projects.values()) roles.set(person.id, role);
  }

  /** Its owner removed this person from the only project. */
  remove({ id }: FakePerson) {
    for (const { roles } of this.projects.values()) roles.delete(id);
  }

  #nameOf = (id: string) => this.#people.get(id)?.name ?? id;

  #peopleOf = ({ roles }: Project) =>
    Array.from(roles, ([id, role]) => ({
      ...{ id, role, name: this.#nameOf(id), image: null },
    }));

  readonly #answers = (me: FakePerson) => {
    const user = { ...me, image: null };
    const find = (id: string) =>
      Effect.suspend(() => {
        const project = this.projects.get(id);
        const role = project?.roles.get(me.id);
        return project && role
          ? Effect.succeed({ project, role })
          : Effect.fail(new ProjectNotFound());
      });
    const owned = (id: string) =>
      Effect.flatMap(find(id), ({ project, role }) =>
        role === "owner"
          ? Effect.succeed(project)
          : Effect.fail(new NotAllowedInProject()),
      );
    const told = ({ id, name, roles }: Project) => {
      const [owner = ""] =
        [...roles].find(([, role]) => role === "owner") ?? [];
      return {
        ...{ id, name, role: roles.get(me.id) ?? "viewer" },
        owner: { id: owner, name: this.#nameOf(owner) },
      };
    };
    const answer = (invitation: string, isJoining: boolean) =>
      Effect.suspend(() => {
        const found = this.#invitations.find(({ id }) => id === invitation);
        if (!found) return Effect.fail(new InvitationNotFound());
        this.#invitations = this.#invitations.filter((one) => one !== found);
        if (isJoining) {
          this.projects.get(found.project)?.roles.set(me.id, found.role);
        }
        return Effect.void;
      });

    return Layer.mergeAll(
      FadeRpcs.toLayer({
        listProjects: () =>
          Effect.sync(() =>
            [...this.projects.values()]
              .filter(({ roles }) => roles.has(me.id))
              .map((one) => ({ ...told(one), people: this.#peopleOf(one) })),
          ),
        getProject: ({ project }) =>
          Effect.map(find(project), ({ project, role }) => ({
            ...told(project),
            you: me.id,
            people: this.#peopleOf(project),
            invited:
              role === "owner"
                ? this.#invitations.filter((one) => one.project === project.id)
                : [],
          })),
        openFiles: ({ project }) =>
          Effect.as(find(project), { token: "token", lasts: 600_000 }),
        makeProject: ({ id = crypto.randomUUID(), name }) =>
          Effect.sync(() => {
            const project = this.projects.get(id) ?? {
              ...{ id, name, roles: new Map([[me.id, "owner" as const]]) },
            };
            this.projects.set(id, project);
            return told(project);
          }),
        renameProject: ({ project, name }) =>
          Effect.map(owned(project), (found) => {
            found.name = name;
          }),
        deleteProject: ({ project }) =>
          Effect.map(owned(project), ({ id }) => {
            this.projects.delete(id);
          }),
        changeRole: ({ project, person, role }) =>
          Effect.map(owned(project), ({ roles }) => {
            roles.set(person, role);
          }),
        removePerson: ({ project, person }) =>
          Effect.flatMap(owned(project), ({ roles }) =>
            roles.delete(person)
              ? Effect.void
              : Effect.fail(new PersonNotFound()),
          ),
        leaveProject: ({ project }) =>
          Effect.map(find(project), ({ project }) => {
            project.roles.delete(me.id);
          }),
        invite: ({ project, email, role }) =>
          Effect.flatMap(owned(project), ({ roles }) => {
            const isIn = [...roles.keys()].some(
              (id) => this.#people.get(id)?.email === email,
            );
            if (isIn) return Effect.fail(new AlreadyInProject());
            const id = `invitation-${++this.#count}`;
            const one = { id, project, email, role, inviter: me.name };
            this.#invitations = [...this.#invitations, one];
            return Effect.void;
          }),
        cancelInvitation: ({ invitation }) => answer(invitation, false),
        listInvitations: () =>
          Effect.sync(() =>
            this.#invitations
              .filter(({ email }) => email === me.email)
              .map((one) => ({
                ...one,
                project: this.projects.get(one.project)?.name ?? "",
              })),
          ),
        acceptInvitation: ({ invitation }) => answer(invitation, true),
        declineInvitation: ({ invitation }) => answer(invitation, false),
        ...{ sendModule: unasked, leaveMarket: unasked, reportModule: unasked },
        ...{ acceptModule: unasked, returnModule: unasked },
        ...{ stopModule: unasked, resumeModule: unasked },
        ...{ dismissReports: unasked, listToReview: unasked },
        listSentModules: () => Effect.succeed([]),
        mayReview: () => Effect.succeed(false),
        listMarket: () => Effect.succeed({ modules: [], stopped: [] }),
        openModule: ({ module }) => {
          const linked = this.linked.get(module);
          return linked
            ? Effect.succeed(linked)
            : Effect.fail(new SharedModuleNotFound());
        },
        openPicture: () => Effect.fail(new SharedModuleNotFound()),
        countAdded: () => Effect.void,
      }),
      Layer.succeed(SignedIn, (call) =>
        Effect.provideService(call, CurrentUser, user),
      ),
      Layer.succeed(Visited, (call) =>
        Effect.provideService(call, Visitor, user),
      ),
    );
  };
}
