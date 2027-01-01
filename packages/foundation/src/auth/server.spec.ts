import type { StudioUser } from "@shikanime-studio/sdk/session";
import { studioRpc } from "@shikanime-studio/sdk/rpc-client";
import { answerRpc } from "@shikanime-studio/sdk/rpc-server";
import { accessProviderOf, accessScopes } from "@shikanime-studio/sdk/scopes";
import {
  CurrentUser,
  NotSignedIn,
  SignedIn,
  Visited,
  Visitor,
} from "@shikanime-studio/sdk/session";
import { OutOfCapacity } from "@shikanime-studio/std/out-of-capacity";
import { genericOAuth, jwt } from "better-auth/plugins";
import { Effect, Layer, Redacted, Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { oneSession } from "./one-session";
import { authWords, studioAuth, studioIdentity } from "./server";

const group = RpcGroup.make(Rpc.make("mine", { success: Schema.String }))
  .middleware(SignedIn)
  .add(
    Rpc.make("anyone", { success: Schema.NullOr(Schema.String) }).middleware(
      Visited,
    ),
  );

/** What the plugin was told, as it keeps it. */
const Configured = Schema.Struct({
  options: Schema.Struct({
    config: Schema.Array(
      Schema.StructWithRest(
        Schema.Struct({
          providerId: Schema.String,
          scopes: Schema.Array(Schema.String),
        }),
        [Schema.Record(Schema.String, Schema.Unknown)],
      ),
    ),
  }),
});

const someone = fc.record({
  id: fc.uuid(),
  name: fc.string(),
  email: fc.emailAddress(),
  image: fc.option(fc.webUrl()),
});

/** An app where the cookie is the id of who is asking. */
function appWith(people: StudioUser[], broken: Error | null = null) {
  let answered = 0;
  const identity = studioIdentity(() => ({
    handler: () => Promise.resolve(new Response()),
    api: {
      getSession: ({ headers }) => {
        if (broken) return Promise.reject(broken);
        const user = people.find(({ id }) => id === headers.get("cookie"));
        return Promise.resolve(user ? { user } : null);
      },
    },
  }));
  const handlers = group.toLayer({
    mine: () =>
      Effect.map(CurrentUser, ({ id }) => {
        answered += 1;
        return id;
      }),
    anyone: () => Effect.map(Visitor, (visitor) => visitor?.id ?? null),
  });
  const { run } = studioRpc(
    "test/Rpc",
    group,
    () => (input, init) =>
      answerRpc(
        group,
        Layer.merge(handlers, identity.layer),
        new Request(input, init),
      ),
    Layer.empty,
  );
  const as = (cookie: string) => ({ headers: { cookie } });
  return {
    mine: (id: string) => run((client) => client("mine", undefined, as(id))),
    anyone: (id: string) =>
      run((client) => client("anyone", undefined, as(id))),
    answered: () => answered,
  };
}

describe("who is asking", () => {
  it("is known to what is only for them, and no one else gets in", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.uniqueArray(someone, { selector: ({ id }) => id, minLength: 1 }),
        fc.uuid(),
        async (people, stranger) => {
          fc.pre(people.every(({ id }) => id !== stranger));
          const app = appWith(people);
          for (const { id } of people) {
            expect(await app.mine(id)).toBe(id);
            expect(await app.anyone(id)).toBe(id);
          }
          await expect(app.mine(stranger)).rejects.toBeInstanceOf(NotSignedIn);
          expect(await app.anyone(stranger)).toBeNull();
          expect(app.answered()).toBe(people.length);
        },
      ),
      { numRuns: 25 },
    );
  });

  it("is no one when the session can't be read", async () => {
    const app = appWith([], new Error("No database"));
    await expect(app.mine("a")).rejects.toBeInstanceOf(NotSignedIn);
    expect(app.answered()).toBe(0);
  });
});

describe("without capacity", () => {
  const cause = new Error("D1's free tier daily row read limit");

  it("tells nobody that they are signed out", async () => {
    const app = appWith([], new Error("Failed query", { cause }));
    await expect(app.mine("a")).rejects.toBeInstanceOf(OutOfCapacity);
    await expect(app.anyone("a")).rejects.toBeInstanceOf(OutOfCapacity);
    expect(app.answered()).toBe(0);
  });

  it("says so where Better Auth has no more than a status", async () => {
    const answerTo = async (error: Error) => {
      const { onAPIError } = studioAuth({
        db: {},
        schema: { rateLimits: {} },
        secret: Effect.succeed(Redacted.make("secret")),
        site: "https://reiya.shikanime.studio",
      });
      const { handlers } = studioIdentity(() => ({
        handler: () => {
          onAPIError.onError(error, { logger: { error: () => undefined } });
          return Promise.resolve(new Response(null, { status: 500 }));
        },
        api: { getSession: () => Promise.resolve(null) },
      }));
      return handlers.GET({ request: new Request("https://app.test") });
    };
    const met = await answerTo(new Error("Failed query", { cause }));
    expect(met.status).toBe(503);
    expect(await met.json()).toMatchObject({ _tag: "OutOfCapacity" });
    expect((await answerTo(new Error("Broken"))).status).toBe(500);
  });
});

describe("the sign-in server of an app", () => {
  const app = {
    db: {},
    schema: { rateLimits: {} },
    secret: Effect.succeed(Redacted.make("secret")),
    site: "https://reiya.shikanime.studio",
  };
  const accounts = {
    accountsSite: "https://accounts.shikanime.studio",
    clientId: "reiya",
    clientSecret: Effect.succeed(Redacted.make("secret")),
  };

  it("has the plugins of every app before its own", () => {
    const { plugins } = studioAuth({ ...app, accounts, plugins: [jwt()] });
    expect(plugins.map(({ id }) => id)).toEqual([
      authWords().id,
      genericOAuth({ config: [] }).id,
      oneSession(accounts).id,
      "jwt",
    ]);
  });

  it("links accounts only when they come from the Accounts Center", () => {
    expect(studioAuth(app)).not.toHaveProperty("account");
    expect(studioAuth({ ...app, accounts })).toHaveProperty(
      "account.accountLinking.trustedProviders",
      [
        "accounts",
        ...Object.keys(accessScopes).map((name) => `accounts-${name}`),
      ],
    );
  });

  it("asks to use another app only where it lives, and for that alone", async () => {
    await fc.assert(
      fc.asyncProperty(fc.webUrl(), fc.webUrl(), async (site, other) => {
        fc.pre(site !== other);
        const { plugins } = studioAuth({
          ...app,
          accounts: { ...accounts, uses: { transfert: site } },
        });
        const oauth: unknown = plugins.find(
          ({ id }: { id: string }) => id === "generic-oauth",
        );
        const { options } = Schema.decodeUnknownSync(Configured)(oauth);
        const [access] = options.config.filter(
          ({ providerId }) => providerId === accessProviderOf("transfert"),
        );
        expect(access).toMatchObject({
          disableSignUp: true,
          authorizationUrlParams: { resource: site },
          tokenUrlParams: { resource: site },
          refreshTokenParams: { resource: site },
        });
        expect(access?.scopes).toContain(accessScopes.transfert);
        // Signing in stays as it was, and asks for nothing more.
        const signIn = options.config.filter(
          ({ providerId }) => providerId === "accounts",
        );
        expect(signIn).toHaveLength(1);
        expect(signIn[0]?.scopes).not.toContain(accessScopes.transfert);
      }),
    );
  });
});
