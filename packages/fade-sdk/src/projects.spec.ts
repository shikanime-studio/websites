import type { Project } from "./project";
import type { ProjectRelease } from "./releases";
import { AppAway } from "@shikanime-studio/sdk/ask";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { Effect, Layer, Result } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { NotAllowedInProject, ProjectNotFound, TooMany } from "./project";
import {
  layer,
  ProjectAccess,
  ProjectCaller,
  ProjectRpcs,
  Projects,
} from "./projects";
import { ProjectRoleSchema } from "./roles";

const id = fc.stringMatching(/^[\w-]{1,64}$/);
const token = fc.stringMatching(/^[a-z0-9]{1,30}$/);
const person = fc.record({
  id: fc.string({ minLength: 1 }),
  name: fc.string(),
});

const project: fc.Arbitrary<Project> = fc.record({
  id,
  name: fc.string(),
  role: fc.constantFrom(...ProjectRoleSchema.literals),
  owner: person,
});

const release: fc.Arbitrary<ProjectRelease> = fc.record({
  id: fc.stringMatching(/^[a-z0-9]{20}$/),
  number: fc.integer({ min: 1 }),
  name: fc.option(fc.string({ maxLength: 200 })),
  photos: fc.integer({ min: 1 }),
  expiresAt: fc.nat(),
  sentAt: fc.nat(),
  sender: person,
});

/** Asks Fade, where the requests are answered like this. */
const ask = <A, E>(
  send: typeof fetch,
  use: (projects: Projects["Service"]) => Effect.Effect<A, E>,
) =>
  Effect.runPromise(
    Effect.flatMap(Projects, use).pipe(
      Effect.result,
      Effect.provide(layer({ site: "https://fade.test" })),
      Effect.provideService(FetchHttpClient.Fetch, send),
    ),
  );

interface Answers {
  readonly list?: readonly Project[];
  readonly make?: Effect.Effect<Project, NotAllowedInProject | TooMany>;
  readonly releases?: Effect.Effect<readonly ProjectRelease[], ProjectNotFound>;
}

/** Fade, for who has this token, and nobody else. */
const fadeFor =
  (known: string, answers: Answers): typeof fetch =>
  (input, init) => {
    const unasked = () => Effect.die("Nobody asks this");
    const handlers = ProjectRpcs.toLayer({
      ...{ get: unasked, rename: unasked, remove: unasked },
      ...{ putPerson: unasked, removePerson: unasked },
      list: () => Effect.succeed(answers.list ?? []),
      make: () => answers.make ?? unasked(),
      releases: () => answers.releases ?? unasked(),
    });
    const access = Layer.succeed(ProjectAccess, (answer, { headers }) =>
      headers.authorization === `Bearer ${known}`
        ? Effect.provideService(answer, ProjectCaller, {
            ...{ app: "sorties", subject: "someone", token: known },
            can: "make",
          })
        : Effect.fail(new NotAuthorized()),
    );
    return answerRpc(
      ProjectRpcs,
      Layer.merge(handlers, access),
      new Request(input, init),
    );
  };

describe("the projects of Fade", () => {
  it("are told to who has a token for them, and to nobody else", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(project),
        token,
        token,
        async (list, known, token) => {
          const told = await ask(fadeFor(known, { list }), (projects) =>
            projects.list({ token }),
          );
          expect(told).toEqual(
            token === known
              ? Result.succeed(list)
              : Result.fail(new NotAuthorized()),
          );
        },
      ),
      { numRuns: 25 },
    );
  });

  it("are made, or not for a reason that can be told", async () => {
    const answer = fc.oneof(
      project.map((made) => Result.succeed(made)),
      fc
        .constantFrom(new NotAllowedInProject(), new TooMany())
        .map((refused) => Result.fail(refused)),
    );
    await fc.assert(
      fc.asyncProperty(answer, fc.uuid(), token, async (made, id, token) => {
        const told = await ask(
          fadeFor(token, { make: Effect.fromResult(made) }),
          ({ make }) => make({ token, id, name: "Project" }),
        );
        expect(told).toEqual(made);
      }),
      { numRuns: 25 },
    );
  });

  it("say what was sent from them, as long as they are there", async () => {
    const answer = fc.oneof(
      fc.array(release).map((sent) => Result.succeed(sent)),
      fc.constant(Result.fail(new ProjectNotFound())),
    );
    await fc.assert(
      fc.asyncProperty(answer, id, token, async (sent, project, token) => {
        const told = await ask(
          fadeFor(token, { releases: Effect.fromResult(sent) }),
          ({ releases }) => releases({ token, project }),
        );
        expect(told).toEqual(sent);
      }),
      { numRuns: 25 },
    );
  });

  it("are away when Fade does not answer, or not with a project", async () => {
    const answer = fc.constantFrom<typeof fetch>(
      () => Promise.reject(new TypeError("offline")),
      () => Promise.resolve(new Response("", { status: 503 })),
      () => Promise.resolve(Response.json({ hello: "there" })),
    );
    await fc.assert(
      fc.asyncProperty(answer, token, async (send, token) => {
        const told = await ask(send, ({ list }) => list({ token }));
        expect(Result.isFailure(told) && told.failure).toBeInstanceOf(AppAway);
      }),
      { numRuns: 10 },
    );
  });
});
