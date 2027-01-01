// @vitest-environment node
import type { StartSchema } from "@shikanime-studio/sorties-sdk/files";
import type { Who } from "../../testings/asking";
import {
  AccountsAway,
  NotAllowed,
} from "@shikanime-studio/foundation/access/contract";
import { AppAway, askApp } from "@shikanime-studio/sdk/ask";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { NotSignedIn } from "@shikanime-studio/sdk/session";
import * as Sorties from "@shikanime-studio/sorties-sdk/contract";
import { Files } from "@shikanime-studio/sorties-sdk/files";
import { NoRoom, StudioFull } from "@shikanime-studio/transfert-sdk/sending";
import { Effect, Layer, Result } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { asking } from "../../testings/asking";
import { SortieGone, SortieRpcs, SortiesAway, sortiesPath } from "./contract";
import { answerSorties } from "./server";

type Answers = (typeof Files)["Service"];

const unasked = () => Effect.die("Nobody asked for this");

/** Fade's server, for someone who gave the permission or did not. */
const serverWith = (answers: Partial<Answers>, who: Who = {}) => {
  const files = { list: unasked, start: unasked, finish: unasked, ...answers };
  return (input: RequestInfo | URL, init?: RequestInit) =>
    answerSorties(new Request(input, init), {
      ...asking(who),
      files: Layer.succeed(Files, files),
    });
};

type Asked = Parameters<typeof serverWith>;

/** What a page of Fade hears back. */
const hear = <A, E>(
  call: Effect.Effect<A, E>,
  ...asked: Asked
): Promise<Result.Result<A, E>> =>
  call.pipe(
    Effect.provideService(FetchHttpClient.Fetch, serverWith(...asked)),
    Effect.result,
    Effect.runPromise,
  );

const where = {
  url: `https://fade.test${sortiesPath}`,
  within: "5 seconds",
} as const;
const list = askApp(SortieRpcs, where, (fade) => fade.list());
const start = (to: typeof StartSchema.Type) =>
  askApp(SortieRpcs, where, (fade) => fade.start(to));
const finish = (delivery: string) =>
  askApp(SortieRpcs, where, (fade) => fade.finish({ delivery }));

const few = { numRuns: 25 };
const transfer = fc.stringMatching(/^[a-z0-9]{20}$/);
const wanted = fc.record({
  token: fc.uuid(),
  transfer,
  files: fc.array(
    fc.record({
      name: fc.string({ minLength: 1, maxLength: 20 }),
      size: fc.integer({ min: 1, max: 1_000_000 }),
    }),
    { minLength: 1, maxLength: 4 },
  ),
});
const choices = fc.array(
  fc.record({
    title: fc.string(),
    startsLocal: fc.constantFrom(null, "2027-07-08", "2027-07-08T10:30"),
    place: fc.option(fc.string()),
    token: fc.uuid(),
  }),
  { maxLength: 5 },
);

describe("sending to a sortie, by way of Fade's server", () => {
  it("passes on what Sorties says, and the permission to it", () =>
    fc.assert(
      fc.asyncProperty(choices, wanted, async (sorties, to) => {
        const started = {
          ...{ id: to.transfer, expiresAt: 1, uploadKey: "key" },
          ...{ arrived: [0], delivery: "delivery" },
        };
        const answers = {
          list: vi.fn(() => Effect.succeed(sorties)),
          start: vi.fn(() => Effect.succeed(started)),
          finish: vi.fn(() => Effect.void),
        };
        const told = await hear(list, answers);
        expect(Result.getOrThrow(told)).toEqual(sorties);
        const opened = await hear(start(to), answers);
        expect(Result.getOrThrow(opened)).toEqual(started);
        await hear(finish("delivery"), answers);
        const token = "a token";
        expect(answers.list).toHaveBeenCalledWith(
          expect.objectContaining({ token }),
        );
        expect(answers.start).toHaveBeenCalledWith({ token, to });
        expect(answers.finish).toHaveBeenCalledWith({
          ...{ token, delivery: "delivery" },
        });
      }),
      few,
    ));

  it.each([
    [{ isIn: false }, new NotSignedIn()],
    [{ token: "never" }, new NotAllowed()],
    [{ token: "taken back" }, new NotAllowed()],
  ] as const)("asks nobody for %j", async (who, error) => {
    expect(await hear(list, {}, who)).toEqual(Result.fail(error));
    expect(await hear(finish("delivery"), {}, who)).toEqual(Result.fail(error));
  });

  it("says that Accounts is away", async () => {
    expect(await hear(list, {}, { token: "unanswered" })).toEqual(
      Result.fail(new AccountsAway()),
    );
  });

  it("says why it could not be sent", () =>
    fc.assert(
      fc.asyncProperty(
        wanted,
        fc.constantFrom(
          [new Sorties.SortieNotFound(), new SortieGone()] as const,
          [new Sorties.NotAllowed(), new SortieGone()] as const,
          [new Sorties.NotConnected(), new Sorties.NotConnected()] as const,
          [new Sorties.TransfertFull(), new NoRoom()] as const,
          [new Sorties.StudioFull(), new StudioFull()] as const,
          [
            new Sorties.TransfertAway({ cause: "x" }),
            new SortiesAway(),
          ] as const,
          [new NotAuthorized(), new NotAllowed()] as const,
          [new AppAway({ cause: "x" }), new SortiesAway()] as const,
        ),
        async (to, [failure, heard]) => {
          const answers = { start: () => Effect.fail(failure) };
          expect(await hear(start(to), answers)).toEqual(Result.fail(heard));
        },
      ),
      few,
    ));
});
