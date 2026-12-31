import {
  FilesAway,
  FilesNotAllowed,
  NoRoomForFiles,
  ProjectNotFound,
} from "@shikanime-studio/fade-sdk/project";
import { NotSignedIn } from "@shikanime-studio/sdk/session";
import { Effect, Exit } from "effect";
import * as fc from "fast-check";
import { expect, it, vi } from "vitest";
import { tokenOfProject } from "./project-access";

/** What Fade's server answers, each time that the page asks. */
const { answer } = vi.hoisted(() => ({
  answer: vi.fn<(project: string) => Effect.Effect<unknown, unknown>>(),
}));
vi.mock("../../rpc/client", () => ({
  call: (
    use: (
      fade: (
        name: string,
        asked: { project: string },
      ) => Effect.Effect<unknown, unknown>,
    ) => Effect.Effect<unknown, unknown>,
  ) => Effect.suspend(() => use((_, { project }) => answer(project))),
}));

const minutes = 60_000;

it("asks once for each project, and again when a pass is old", () =>
  fc.assert(
    fc.asyncProperty(
      fc.uniqueArray(fc.uuid(), { minLength: 1, maxLength: 3 }),
      fc.boolean(),
      async (projects, isLasting) => {
        answer.mockReset();
        answer.mockImplementation((project) =>
          Effect.succeed({
            ...{ token: `of ${project}`, lasts: isLasting ? 10 * minutes : 0 },
          }),
        );
        for (const project of projects) {
          const token = tokenOfProject(project);
          for (let time = 0; time < 2; time++) {
            expect(await Effect.runPromise(token)).toBe(`of ${project}`);
          }
        }
        expect(answer).toHaveBeenCalledTimes(
          projects.length * (isLasting ? 1 : 2),
        );
      },
    ),
    { numRuns: 20 },
  ));

it("tells who may not from a server that does not answer", async () => {
  const refusals = [ProjectNotFound, FilesNotAllowed, NoRoomForFiles];
  for (const Refusal of [...refusals, NotSignedIn]) {
    answer.mockReturnValue(Effect.fail(new Refusal()));
    expect(await Effect.runPromise(tokenOfProject("p"))).toBeNull();
  }
  answer.mockReturnValue(Effect.fail(new FilesAway()));
  const exit = await Effect.runPromiseExit(tokenOfProject("p"));
  expect(Exit.hasDies(exit)).toBe(true);
});
