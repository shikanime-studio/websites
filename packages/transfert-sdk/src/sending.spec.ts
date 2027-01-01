import type { Recipient } from "./recipients";
import type { OpenedTransfer } from "./transfer";
import { AppAway } from "@shikanime-studio/sdk/ask";
import { NotAuthorized } from "@shikanime-studio/sdk/not-authorized";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { TooFast } from "@shikanime-studio/sdk/too-fast";
import { Effect, Layer, Result } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { addressesIn, EmailOutcome } from "./recipients";
import {
  layer,
  LinkGone,
  NoRoom,
  OtherFiles,
  Sender,
  Sending,
  SendingAccess,
  SendingRpcs,
  StudioFull,
} from "./sending";
import { fileUrl, MaxFiles } from "./transfer";

const site = "https://transfert.test";
const id = fc.stringMatching(/^[a-z0-9]{20}$/);
const token = fc.stringMatching(/^[a-z0-9]{1,30}$/);

const opened: fc.Arbitrary<(typeof OpenedTransfer)["Type"]> = fc.record({
  id,
  expiresAt: fc.nat(),
  uploadKey: fc.string(),
  arrived: fc.array(fc.nat(MaxFiles - 1)),
});
const recipients: fc.Arbitrary<Recipient[]> = fc.array(
  fc.record({
    address: fc.emailAddress(),
    outcome: fc.constantFrom(...EmailOutcome.literals),
  }),
);
const { addresses } = addressesIn("a@example.com");
const files = [{ name: "a.jpg", size: 1 }];

/** Asks Transfert, where the requests are answered like this. */
const ask = <A, E>(
  send: typeof fetch,
  use: (sending: Sending["Service"]) => Effect.Effect<A, E>,
) =>
  Effect.runPromise(
    Effect.flatMap(Sending, use).pipe(
      Effect.result,
      Effect.provide(layer({ site })),
      Effect.provideService(FetchHttpClient.Fetch, send),
    ),
  );

interface Answers {
  readonly open?: Effect.Effect<
    (typeof OpenedTransfer)["Type"],
    NoRoom | StudioFull | TooFast | OtherFiles
  >;
  readonly email?: Effect.Effect<readonly Recipient[], LinkGone>;
}

/** Transfert, for who has this token, and nobody else. */
const transfertFor =
  (known: string, answers: Answers): typeof fetch =>
  (input, init) => {
    const unasked = () => Effect.die("Nobody asks this");
    const handlers = SendingRpcs.toLayer({
      open: () => answers.open ?? unasked(),
      email: () => answers.email ?? unasked(),
      revoke: () => Effect.void,
    });
    const access = Layer.succeed(SendingAccess, (answer, { headers }) =>
      headers.authorization === `Bearer ${known}`
        ? Effect.provideService(answer, Sender, {
            ...{ userId: "a", subject: "b", app: "sorties" },
          })
        : Effect.fail(new NotAuthorized()),
    );
    return answerRpc(
      SendingRpcs,
      Layer.merge(handlers, access),
      new Request(input, init),
    );
  };

describe("sending with Transfert", () => {
  it("opens a link, or says why there is none", async () => {
    const answer = fc.oneof(
      opened.map((link) => Result.succeed(link)),
      fc
        .constantFrom(
          ...[new NoRoom(), new StudioFull(), new TooFast(), new OtherFiles()],
        )
        .map((refused) => Result.fail(refused)),
    );
    await fc.assert(
      fc.asyncProperty(answer, token, async (link, token) => {
        const told = await ask(
          transfertFor(token, { open: Effect.fromResult(link) }),
          ({ open }) => open({ token, title: "", files }),
        );
        expect(told).toEqual(link);
      }),
      { numRuns: 25 },
    );
  });

  it("emails a link, as long as it is there", async () => {
    const answer = fc.oneof(
      recipients.map((all) => Result.succeed(all)),
      fc.constant(Result.fail(new LinkGone())),
    );
    await fc.assert(
      fc.asyncProperty(answer, id, token, async (went, id, token) => {
        const told = await ask(
          transfertFor(token, { email: Effect.fromResult(went) }),
          ({ email }) => email({ token, id, addresses, language: "en" }),
        );
        expect(told).toEqual(went);
      }),
      { numRuns: 25 },
    );
  });

  it("does nothing for who has no token of it", async () => {
    await fc.assert(
      fc.asyncProperty(id, token, token, async (id, known, token) => {
        const told = await ask(transfertFor(known, {}), ({ revoke }) =>
          revoke({ token, id }),
        );
        expect(told).toEqual(
          token === known
            ? Result.succeed(undefined)
            : Result.fail(new NotAuthorized()),
        );
      }),
      { numRuns: 25 },
    );
  });

  it("puts a file in its place, byte for byte", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uint8Array({ minLength: 1 }),
        fc.nat(MaxFiles - 1),
        fc.constantFrom(200, 201, 401, 404, 500),
        id,
        token,
        async (bytes, position, status, id, token) => {
          let stored: Uint8Array | null = null;
          const told = await ask(
            async (input, init) => {
              const request = new Request(input, init);
              expect(request.method).toBe("PUT");
              expect(request.url).toBe(fileUrl(site, id, position));
              expect(request.headers.get("authorization")).toBe(
                `Bearer ${token}`,
              );
              stored = new Uint8Array(await request.arrayBuffer());
              return new Response(null, { status });
            },
            ({ store }) =>
              store({
                ...{ token, id, position, size: bytes.length },
                body: new Blob([bytes]).stream(),
              }),
          );
          expect(stored).toEqual(bytes);
          expect(Result.isSuccess(told)).toBe(status < 300);
          if (Result.isSuccess(told)) return;
          expect(told.failure).toBeInstanceOf(
            status === 401 ? NotAuthorized : AppAway,
          );
        },
      ),
      { numRuns: 25 },
    );
  });

  it("is away when Transfert does not answer, or not with a link", async () => {
    const answer = fc.constantFrom<typeof fetch>(
      () => Promise.reject(new TypeError("offline")),
      () => Promise.resolve(new Response("", { status: 503 })),
      () => Promise.resolve(Response.json({ hello: "there" })),
    );
    await fc.assert(
      fc.asyncProperty(answer, token, async (send, token) => {
        const told = await ask(send, ({ open }) =>
          open({ token, title: "", files }),
        );
        expect(Result.isFailure(told) && told.failure).toBeInstanceOf(AppAway);
      }),
      { numRuns: 10 },
    );
  });
});
