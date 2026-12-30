import type { AskedApp } from "./ask";
import { Effect, Exit, Result, Schema } from "effect";
import { FetchHttpClient } from "effect/http";
import { Rpc, RpcGroup } from "effect/rpc";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { AppAway, askApp } from "./ask";
import { answerRpc } from "./rpc-server";

class Refused extends Schema.TaggedError<Refused>()("Refused", {
  why: Schema.String,
}) {}

const group = RpcGroup.make(
  Rpc.make("double", {
    payload: { text: Schema.String },
    success: Schema.String,
    error: Refused,
  }),
);

const url = "https://other.test/rpc/words";
/** Asks an app that answers its requests like this. */
const ask = (
  text: string,
  send: typeof fetch,
  { within = 5000, ...app }: Partial<AskedApp> = { token: "a-token" },
) =>
  askApp(group, { url, ...app, within }, (app) => app.double({ text })).pipe(
    Effect.provideService(FetchHttpClient.Fetch, send),
    Effect.runPromiseExit,
  );

describe("askApp", () => {
  it("says who asks, and nothing for what is public", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.option(fc.stringMatching(/^[\w.-]{1,20}$/), { nil: undefined }),
        async (token) => {
          const shown: Array<string | null> = [];
          await ask(
            "",
            (input, init) => {
              const { headers } = new Request(input, init);
              shown.push(headers.get("authorization"));
              return Promise.resolve(new Response());
            },
            { token },
          );
          expect(shown).toEqual([
            token === undefined ? null : `Bearer ${token}`,
          ]);
        },
      ),
    );
  });

  it("brings back what the other app says, or why it refuses", async () => {
    await fc.assert(
      fc.asyncProperty(fc.string(), fc.boolean(), async (text, refuses) => {
        const asked: Request[] = [];
        const handlers = group.toLayer({
          double: ({ text }) =>
            refuses
              ? Effect.fail(new Refused({ why: text }))
              : Effect.succeed(text + text),
        });
        const exit = await ask(text, (input, init) => {
          const request = new Request(input, init);
          asked.push(request.clone());
          return answerRpc(group, handlers, request);
        });
        expect(exit).toEqual(
          refuses
            ? Exit.fail(new Refused({ why: text }))
            : Exit.succeed(text + text),
        );
        // An address is the same with a slash at its end.
        expect(asked.map(({ url }) => url.replace(/\/$/, ""))).toEqual([url]);
        expect(asked[0]?.headers.get("authorization")).toBe("Bearer a-token");
      }),
    );
  });

  it("fails, and never breaks, whatever else comes back", async () => {
    const answer = fc.oneof(fc.string(), fc.json());
    const status = fc.constantFrom(200, 400, 401, 404, 500, 503);
    await fc.assert(
      fc.asyncProperty(answer, status, async (body, status) => {
        const exit = await ask("", () =>
          Promise.resolve(new Response(body, { status })),
        );
        expect(Exit.isFailure(exit) && Exit.hasFails(exit)).toBe(true);
      }),
    );
  });

  it("does not wait longer than it was told", async () => {
    const exit = await ask("", () => new Promise(() => {}), { within: 20 });
    const error = Exit.findError(exit);
    expect(Result.isSuccess(error) && error.success).toBeInstanceOf(AppAway);
  });
});
