import type { SendOptions } from "./server";
import { languages } from "@shikanime-studio/design/i18n/languages";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { Effect, Layer, Result } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { askApp } from "../access/ask";
import {
  NoRoom,
  Sender,
  SendingAccess,
  sendingPath,
  SendingRpcs,
} from "../access/sending";
import { CurrentUser, NotSignedIn, SignedIn } from "../auth/session";
import { accounts } from "../auth/tables";
import { answerRpc } from "../rpc-server";
import { sendPath, SendRpcs } from "./contract";
import { NotConnected, TransfertAway } from "./failures";
import { answerBack, answerSend } from "./server";
import { sendingWordIn } from "./words";

const Site = "https://transfert.test";
const user = { id: "me", name: "Me", email: "me@example.com", image: null };

/** Transfert, which says whose token it was asked with. */
const transfert = (isFull: boolean) =>
  Layer.merge(
    SendingRpcs.toLayer({
      open: () =>
        isFull
          ? Effect.fail(new NoRoom())
          : Effect.map(Sender, ({ userId }) => ({
              ...{ id: "a".repeat(20), expiresAt: 1, arrived: [] },
              uploadKey: userId,
            })),
      email: ({ addresses }) =>
        Effect.succeed(
          addresses.map((email) => ({ email, outcome: "sent" as const })),
        ),
      revoke: () => Effect.void,
    }),
    Layer.succeed(SendingAccess, (call, { headers }) =>
      Effect.provideService(call, Sender, {
        userId: headers.authorization ?? "",
        ...{ subject: "", app: "" },
      }),
    ),
  );

const identity = (isIn: boolean) =>
  Layer.succeed(SignedIn, (call) =>
    isIn
      ? Effect.provideService(call, CurrentUser, user)
      : Effect.fail(new NotSignedIn()),
  );

const database = (permission: readonly string[] | null) =>
  drizzle(() => Promise.resolve({ rows: permission ? [permission] : [] }));
const permissions = database(["mine"]);

const open = (options: Partial<SendOptions>, isIn = true) =>
  askApp(
    SendRpcs,
    { url: `https://app.test${sendPath}`, within: "5 seconds" },
    (app) => app.open({ title: "", files: [{ name: "a", size: 1 }] }),
  ).pipe(
    Effect.provideService(FetchHttpClient.Fetch, (input, init) =>
      answerSend(new Request(input, init), {
        site: Site,
        identity: identity(isIn),
        db: () => permissions,
        accounts,
        auth: () => ({
          api: {
            getAccessToken: ({ body: { accountId } }) =>
              Promise.resolve({ accessToken: accountId }),
          },
        }),
        ...options,
      }),
    ),
    Effect.result,
    Effect.runPromise,
  );

/** What the app's server finds at the address of Transfert. */
const answering = (
  answer: (request: Request) => Response | Promise<Response>,
): Pick<SendOptions, "send"> => ({
  send: async (input, init) => {
    const request = new Request(input, init);
    expect(request.url).toBe(`${Site}${sendingPath}`);
    return answer(request);
  },
});
const working = (isFull: boolean) =>
  answering((request) => answerRpc(SendingRpcs, transfert(isFull), request));

describe("what a page asks of Transfert through its own server", () => {
  it("is asked in the name of who is signed in", async () => {
    expect(await open(working(false))).toMatchObject(
      Result.succeed({
        site: Site,
        uploadKey: "Bearer mine",
      }),
    );
  });

  it("is refused by the name of what is wrong", async () => {
    expect(await open(working(true))).toEqual(Result.fail(new NoRoom()));
    expect(await open({}, false)).toEqual(Result.fail(new NotSignedIn()));
    expect(await open({ db: () => database(null) })).toEqual(
      Result.fail(new NotConnected()),
    );
    const without = (error: Error) => ({
      auth: () => ({
        api: { getAccessToken: () => Promise.reject(error) },
      }),
    });
    expect(
      await open(without(Object.assign(new Error("no"), { statusCode: 400 }))),
    ).toEqual(Result.fail(new NotConnected()));
    const broken = await open(without(new Error("The database is away")));
    expect(Result.isFailure(broken) && broken.failure).toBeInstanceOf(
      TransfertAway,
    );
    const silent = await open(
      answering(() => new Response("?", { status: 502 })),
    );
    expect(Result.isFailure(silent) && silent.failure).toBeInstanceOf(
      TransfertAway,
    );
  });
});

it("tells who comes back whether it was allowed, in their language", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.constantFrom(...languages),
      fc.option(fc.string()),
      async ({ code }, error) => {
        const address = new URL(sendPath, "https://app.test");
        if (error !== null) address.searchParams.set("error", error);
        const answer = answerBack(
          new Request(address, {
            headers: { cookie: `studio-language=${code}` },
          }),
        );
        const page = await answer.text();
        expect(page).toContain(
          sendingWordIn(
            code,
            error === null ? "sending.allowed" : "sending.notAllowed",
          ),
        );
        expect(page.includes("window.close")).toBe(error === null);
      },
    ),
  );
});
