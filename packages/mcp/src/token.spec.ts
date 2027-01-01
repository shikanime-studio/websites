import type { Kept } from "./key-file";
import type { TokenOptions } from "./token";
import { Effect } from "effect";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { makeToken } from "./token";

/** Renewing what lets a program in online, with Accounts stood in for. */

const options: TokenOptions = {
  margin: "30 seconds",
  accountsSite: "https://accounts.test",
  accounts: "1 second",
};
const key = "0123456789abcdef".repeat(4);

/**
 * Accounts, where each renewal gives `life` seconds. It is good once, or also
 * right after that, for programs that ask at the same time.
 */
function accountsWith(life: number, { again = false } = {}) {
  let given = 0;
  const good = new Set(["r0"]);
  let isThere = true;
  const send: typeof fetch = async (input, init) => {
    if (!isThere) throw new TypeError("offline");
    const body = new URLSearchParams(await new Request(input, init).text());
    const renewal = body.get("refresh_token") ?? "";
    if (!good.has(renewal)) {
      return Response.json({ error: "invalid_grant" }, { status: 400 });
    }
    if (!again) good.delete(renewal);
    given++;
    good.add(`r${given}`);
    return Response.json({
      access_token: `t${given}`,
      expires_in: life,
      refresh_token: `r${given}`,
    });
  };
  return {
    send,
    renewed: () => given,
    leave: () => {
      isThere = false;
    },
  };
}

/** A file that every program on the computer reads. */
function fileWith(first: Kept | null) {
  let kept = first;
  return {
    now: () => kept,
    file: {
      read: Effect.sync(() => kept),
      write: (next: Kept) =>
        Effect.sync(() => {
          kept = next;
        }),
    },
  };
}

const run = <A>(send: typeof fetch, effect: Effect.Effect<A>) =>
  Effect.runPromise(Effect.provideService(effect, FetchHttpClient.Fetch, send));

describe("the token for the apps online", () => {
  it("is asked for once, however many calls there are, until it ends", async () => {
    await fc.assert(
      fc.asyncProperty(fc.integer({ min: 1, max: 20 }), async (calls) => {
        const { send, renewed } = accountsWith(600);
        const { file, now } = fileWith({ key, renewal: "r0" });
        const tokens = await run(
          send,
          Effect.flatMap(makeToken(options, file), (token) =>
            Effect.all(
              Array.from({ length: calls }, () => token),
              { concurrency: "unbounded" },
            ),
          ),
        );
        expect(new Set(tokens)).toEqual(new Set(["t1"]));
        expect(renewed()).toBe(1);
        expect(now()).toEqual({ key, renewal: "r1" });
      }),
      { numRuns: 20 },
    );
  });

  it("goes on between programs that take turns", async () => {
    const { send } = accountsWith(1);
    const { file } = fileWith({ key, renewal: "r0" });
    await run(
      send,
      Effect.gen(function* () {
        const programs = [
          yield* makeToken(options, file),
          yield* makeToken(options, file),
        ];
        for (let turn = 1; turn < 7; turn++) {
          expect(yield* programs[turn % 2]!).toBe(`t${turn}`);
        }
      }),
    );
  });

  it("goes on between two programs that ask at the same time", async () => {
    const { send } = accountsWith(1, { again: true });
    const { file, now } = fileWith({ key, renewal: "r0" });
    await run(
      send,
      Effect.gen(function* () {
        const one = yield* makeToken(options, file);
        const other = yield* makeToken(options, file);
        for (let turn = 0; turn < 5; turn++) {
          const tokens = yield* Effect.all([one, other], {
            concurrency: "unbounded",
          });
          expect(tokens).not.toContain(null);
        }
      }),
    );
    expect(now()?.renewal).not.toBeNull();
  });

  it("leaves the sign-in of who came meanwhile", async () => {
    const other = { key: "f".repeat(64), renewal: "of another" };
    const { file, now } = fileWith({ key, renewal: "taken back" });
    const { send: refuse } = accountsWith(600);
    const send: typeof fetch = async (input, init) => {
      await Effect.runPromise(file.write(other));
      return refuse(input, init);
    };
    expect(
      await run(send, Effect.flatten(makeToken(options, file))),
    ).toBeNull();
    expect(now()).toEqual(other);
  });

  it("ends with the access, and leaves the key for this computer", async () => {
    const { send } = accountsWith(600);
    const { file, now } = fileWith({ key, renewal: "taken back" });
    expect(
      await run(send, Effect.flatten(makeToken(options, file))),
    ).toBeNull();
    expect(now()).toEqual({ key, renewal: null });
  });

  it("keeps the sign-in while there is no connection", async () => {
    const { send, leave } = accountsWith(600);
    leave();
    const kept = { key, renewal: "r0" };
    const { file, now } = fileWith(kept);
    expect(
      await run(send, Effect.flatten(makeToken(options, file))),
    ).toBeNull();
    expect(now()).toEqual(kept);
  });
});
