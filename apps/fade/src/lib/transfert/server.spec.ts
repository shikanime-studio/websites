// @vitest-environment node
import type { Written } from "@shikanime-studio/transfert-sdk/recipients";
import type { NewTransfer } from "@shikanime-studio/transfert-sdk/transfer";
import type { Who } from "../../testings/asking";
import {
  AccountsAway,
  NotAllowed,
} from "@shikanime-studio/foundation/access/contract";
import { AppAway, askApp } from "@shikanime-studio/sdk/ask";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { NotSignedIn } from "@shikanime-studio/sdk/session";
import { TooFast } from "@shikanime-studio/sdk/too-fast";
import { addressesIn } from "@shikanime-studio/transfert-sdk/recipients";
import {
  LinkGone,
  NoRoom,
  OtherFiles,
  Sending,
  StudioFull,
} from "@shikanime-studio/transfert-sdk/sending";
import { Effect, Layer, Result } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { asking } from "../../testings/asking";
import { transfertPath, TransfertRpcs, TransfertSilent } from "./contract";
import { answerTransfert } from "./server";

type Answers = (typeof Sending)["Service"];

const unasked = () => Effect.die("Nobody asked for this");

/** What a page of Fade hears back, by way of its server. */
const hear = <A, E>(
  call: Effect.Effect<A, E>,
  answers: Partial<Answers>,
  who: Who = {},
): Promise<Result.Result<A, E>> => {
  const sending = Layer.succeed(Sending, {
    ...{ open: unasked, store: unasked, email: unasked, revoke: unasked },
    ...answers,
  });
  return call.pipe(
    Effect.provideService(FetchHttpClient.Fetch, (input, init) =>
      answerTransfert(new Request(input, init), { ...asking(who), sending }),
    ),
    Effect.result,
    Effect.runPromise,
  );
};

const where = {
  url: `https://fade.test${transfertPath}`,
  within: "5 seconds",
} as const;
const check = askApp(TransfertRpcs, where, (fade) => fade.check());
const open = (transfer: typeof NewTransfer.Type) =>
  askApp(TransfertRpcs, where, (fade) => fade.open(transfer));
const email = (id: string, addresses: Written["addresses"]) =>
  askApp(TransfertRpcs, where, (fade) =>
    fade.email({ id, addresses, language: "en" }),
  );
const revoke = (id: string) =>
  askApp(TransfertRpcs, where, (fade) => fade.revoke({ id }));

const few = { numRuns: 25 };
const id = fc.stringMatching(/^[a-z0-9]{20}$/);
const transfer = fc.record({
  id,
  title: fc.string({ maxLength: 20 }),
  files: fc.array(
    fc.record({
      name: fc.string({ minLength: 1, maxLength: 20 }),
      size: fc.integer({ min: 1, max: 1_000_000 }),
    }),
    { minLength: 1, maxLength: 4 },
  ),
});
const address = fc
  .stringMatching(/^[a-z]{3,9}$/)
  .map((at) => addressesIn(`${at}@a.test`).addresses);

describe("making a link, by way of Fade's server", () => {
  it("passes on what Transfert says, and the permission to it", () =>
    fc.assert(
      fc.asyncProperty(transfer, address, async (wanted, to) => {
        const opened = {
          ...{ id: wanted.id, expiresAt: 1, uploadKey: "key", arrived: [0] },
        };
        const told = to.map((address) => ({
          address,
          outcome: "sent" as const,
        }));
        const answers = {
          open: vi.fn(() => Effect.succeed(opened)),
          email: vi.fn(() => Effect.succeed(told)),
          revoke: vi.fn(() => Effect.void),
        };
        expect(Result.isSuccess(await hear(check, answers))).toBe(true);
        expect(await hear(open(wanted), answers)).toEqual(
          Result.succeed(opened),
        );
        expect(await hear(email(wanted.id, to), answers)).toEqual(
          Result.succeed(told),
        );
        await hear(revoke(wanted.id), answers);
        const token = "a token";
        expect(answers.open).toHaveBeenCalledWith({ ...wanted, token });
        expect(answers.email).toHaveBeenCalledWith({
          ...{ token, id: wanted.id, addresses: to, language: "en" },
        });
        expect(answers.revoke).toHaveBeenCalledWith({ token, id: wanted.id });
      }),
      few,
    ));

  it.each([
    [{ isIn: false }, new NotSignedIn()],
    [{ token: "never" }, new NotAllowed()],
    [{ token: "taken back" }, new NotAllowed()],
    [{ token: "unanswered" }, new AccountsAway()],
  ] as const)("asks nobody for %j", (who, error) =>
    fc.assert(
      fc.asyncProperty(transfer, async (wanted) => {
        const refused = Result.fail(error);
        expect(await hear(check, {}, who)).toEqual(refused);
        expect(await hear(open(wanted), {}, who)).toEqual(refused);
        expect(await hear(revoke(wanted.id), {}, who)).toEqual(refused);
      }),
      few,
    ),
  );

  it("says why there is no link", () =>
    fc.assert(
      fc.asyncProperty(
        transfer,
        fc.constantFrom(
          [new NoRoom(), new NoRoom()] as const,
          [new StudioFull(), new StudioFull()] as const,
          [new TooFast(), new TooFast()] as const,
          [new OtherFiles(), new OtherFiles()] as const,
          [new NotAuthorized(), new NotAllowed()] as const,
          [new AppAway({ cause: "x" }), new TransfertSilent()] as const,
        ),
        async (wanted, [failure, heard]) => {
          const answers = { open: () => Effect.fail(failure) };
          expect(await hear(open(wanted), answers)).toEqual(Result.fail(heard));
        },
      ),
      few,
    ));

  it("says that a link ended before it was emailed", () =>
    fc.assert(
      fc.asyncProperty(id, address, async (id, to) => {
        const answers = { email: () => Effect.fail(new LinkGone()) };
        expect(await hear(email(id, to), answers)).toEqual(
          Result.fail(new LinkGone()),
        );
      }),
      few,
    ));
});
