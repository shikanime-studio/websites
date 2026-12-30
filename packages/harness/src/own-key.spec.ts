import type { Call, Reply } from "./model";
import type { Tool } from "./tool";
import { ANTHROPIC_MODELS } from "@earendil-works/pi-ai/providers/anthropic.models";
import { GOOGLE_MODELS } from "@earendil-works/pi-ai/providers/google.models";
import { OPENROUTER_MODELS } from "@earendil-works/pi-ai/providers/openrouter.models";
import { Effect, Redacted, Schema, Stream } from "effect";
import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as Conversation from "./conversation";
import * as OwnKey from "./own-key";
import { sent } from "./provider-fixture";

const hosts = {
  anthropic: "api.anthropic.com",
  google: "generativelanguage.googleapis.com",
  openrouter: "openrouter.ai",
};
const starts = {
  anthropic: "sk-ant-api03-",
  google: "",
  openrouter: "sk-or-v1-",
};

const own: fc.Arbitrary<OwnKey.OwnKey> = fc
  .constantFrom(...OwnKey.ProviderId.literals)
  .chain((provider) =>
    fc.record({
      provider: fc.constant(provider),
      model: fc.constantFrom(
        ...OwnKey.providers[provider].models.map(({ id }) => id),
      ),
      key: fc
        .stringMatching(/^[\w-]{30,60}$/)
        .map((text) => Redacted.make(starts[provider] + text)),
    }),
  );

const call = fc.record<Call>({
  tool: fc.constantFrom("light", "color"),
  input: fc.record({ amount: fc.integer({ min: -100, max: 100 }) }),
});
const work = fc.array(
  fc.record<Reply>({
    text: fc.constant(""),
    calls: fc.array(call, { minLength: 1, maxLength: 3 }),
  }),
  { maxLength: 3 },
);
const said = fc.stringMatching(/^[a-z]{1,20}$/);

const signature = (at: number) => btoa(`signed${String(at).padStart(3)}`);

interface Asked {
  readonly address: URL;
  readonly headers: Headers;
  readonly body: string;
}

/** The provider, played: it gives these answers and keeps what it was sent. */
function provider(answers: ReadonlyArray<() => Response>) {
  const asked: Array<Asked> = [];
  vi.stubGlobal(
    "fetch",
    async (input: string | URL | Request, init?: RequestInit) => {
      const request = new Request(input, init);
      const answer = answers[Math.min(asked.length, answers.length - 1)];
      asked.push({
        address: new URL(request.url),
        headers: request.headers,
        body: await request.text(),
      });
      if (!answer) throw new TypeError("Failed to fetch");
      return answer();
    },
  );
  return asked;
}

const refusal =
  (status: number, body: object = {}) =>
  () =>
    new Response(JSON.stringify(body), {
      status,
      // As providers say it. Without it, a test would wait for each retry.
      headers: {
        "x-should-retry": "false",
        "content-type": "application/json",
      },
    });

const tools = (ran: Array<unknown>) =>
  ["light", "color"].map((name): Tool => ({
    ...{ name, description: `Sets ${name}` },
    inputSchema: {
      type: "object",
      properties: { amount: { type: "integer", minimum: -100, maximum: 100 } },
      required: ["amount"],
    },
    run: (input) =>
      Effect.sync(() => {
        ran.push({ tool: name, input });
        return "Done";
      }),
  }));

const ask = (model: OwnKey.OwnKey, ran: Array<unknown>, asks: Array<string>) =>
  Effect.gen(function* () {
    const made = yield* Conversation.make({
      ...{ model, instructions: "Edit.", tools: tools(ran) },
    });
    const events = yield* Effect.forEach(asks, (text) =>
      Stream.runCollect(made.ask({ text, situation: "light 0" })),
    );
    return events.flatMap((all) => [...all]);
  }).pipe(Effect.scoped);

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("a model with a key", () => {
  it(
    "does what the model asks for, at any provider",
    () =>
      fc.assert(
        fc.asyncProperty(own, work, said, async (model, rounds, text) => {
          const replies = [...rounds, { text, calls: [] }];
          const asked = provider(
            replies.map(
              (reply, at) => () => sent[model.provider](reply, signature(at)),
            ),
          );
          const ran: Array<unknown> = [];
          const events = await Effect.runPromise(ask(model, ran, ["Brighter"]));
          expect(ran).toEqual(rounds.flatMap(({ calls }) => calls));
          expect(events.at(-1)).toEqual({ _tag: "Said", text });
          // What a model signed has to come back to it, or it refuses to go on.
          for (const [at, { body }] of asked.entries()) {
            for (let before = 0; before < at; before++) {
              expect(body).toContain(signature(before));
            }
          }
        }),
        { numRuns: 40 },
      ),
    60_000,
  );

  it(
    "only ever adds to what it was told before",
    () =>
      fc.assert(
        fc.asyncProperty(
          own,
          fc.array(said, { minLength: 4, maxLength: 6 }),
          async (model, asks) => {
            const asked = provider([
              () =>
                sent[model.provider]({ text: "ok", calls: [] }, signature(0)),
            ]);
            await Effect.runPromise(ask(model, [], asks));
            expect(asked).toHaveLength(asks.length);
            for (const [at, { body }] of asked.entries()) {
              for (const text of asks.slice(0, at + 1)) {
                expect(body).toContain(text);
              }
            }
          },
        ),
        { numRuns: 20 },
      ),
    60_000,
  );

  it(
    "shows the key to its provider alone, and only as a header",
    () =>
      fc.assert(
        fc.asyncProperty(
          own,
          fc.constantFrom(200, 400, 401, 403, 404, 429, 500),
          async (model, status) => {
            const key = Redacted.value(model.key);
            const asked = provider([
              status === 200
                ? () =>
                    sent[model.provider](
                      { text: "ok", calls: [] },
                      signature(0),
                    )
                : refusal(status, { error: { message: `Wrong: ${key}` } }),
            ]);
            const exits = [
              await Effect.runPromiseExit(ask(model, [], ["Brighter"])),
              await Effect.runPromiseExit(OwnKey.check(model)),
            ];
            expect(JSON.stringify(exits)).not.toContain(key);
            expect(String(model.key)).not.toContain(key);
            expect(asked.length).toBeGreaterThan(1);
            for (const { address, headers, body } of asked) {
              expect(address.host).toBe(hosts[model.provider]);
              expect(address.href + body).not.toContain(key);
              const shown = Array.from(headers.values(), (value) =>
                value.replace("Bearer ", ""),
              );
              expect(shown).toContain(key);
              expect([...headers.keys()].join()).not.toContain("stainless");
            }
          },
        ),
        { numRuns: 40 },
      ),
    60_000,
  );

  const wrongKey = { error: { details: [{ reason: "API_KEY_INVALID" }] } };
  it.each([
    ["refused", refusal(401)],
    ["refused", refusal(403)],
    ["refused", refusal(400, wrongKey)],
    ["broken", refusal(400)],
    ["unpaid", refusal(402)],
    ["missing", refusal(404)],
    ["tooLong", refusal(413)],
    ["busy", refusal(429)],
    ["away", refusal(500)],
    ["away", undefined],
  ] as const)(
    "says why it can't: %s",
    async (reason, answer) => {
      await fc.assert(
        fc.asyncProperty(own, async (model) => {
          provider(answer ? [answer] : []);
          const checked = await Effect.runPromise(
            Effect.flip(OwnKey.check(model)),
          );
          expect(checked.reason).toBe(reason);
          const failed = await Effect.runPromise(
            Effect.flip(ask(model, [], ["Brighter"])),
          );
          expect(failed.reason).toBe(reason);
        }),
        { numRuns: 4 },
      );
    },
    60_000,
  );

  it("is kept as it was, and is no key when it can't be one", async () => {
    const read = Schema.decodeUnknownOption(OwnKey.OwnKey);
    const write = Schema.encodeSync(OwnKey.OwnKey);
    await fc.assert(
      fc.property(own, (model) => {
        const kept = read(JSON.parse(JSON.stringify(write(model))));
        expect(kept).toMatchObject({ value: { model: model.model } });
      }),
    );
    await fc.assert(
      fc.property(
        fc.constantFrom("", "sk-ant-oat01-", "sk-ant-admin01-"),
        fc.stringMatching(/^[\w-]{30,60}$/),
        (start, rest) => {
          const wrong = {
            ...{ provider: "anthropic", model: "claude-haiku-5-5" },
            key: `${start}${rest}`,
          };
          expect(read(wrong)).toMatchObject({ _tag: "None" });
        },
      ),
    );
  });

  it("offers only models that Pi knows", () => {
    const known = {
      anthropic: Object.keys(ANTHROPIC_MODELS),
      google: Object.keys(GOOGLE_MODELS),
      openrouter: Object.keys(OPENROUTER_MODELS),
    };
    for (const id of OwnKey.ProviderId.literals) {
      for (const { id: model } of OwnKey.providers[id].models) {
        expect(known[id]).toContain(model);
      }
    }
  });
});
