import type { Call, Reply } from "./model";
import type { Tool } from "./tool";
import { HUGGINGFACE_MODELS } from "@earendil-works/pi-ai/providers/huggingface.models";
import { OPENROUTER_MODELS } from "@earendil-works/pi-ai/providers/openrouter.models";
import { Effect, Redacted, Schema, Stream } from "effect";
import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as Conversation from "./conversation";
import * as OwnKey from "./own-key";
import { sent } from "./testings/provider";

const hosts = {
  openrouter: ["openrouter.ai"],
  huggingface: ["huggingface.co", "router.huggingface.co"],
};
const starts = {
  openrouter: "sk-or-v1-",
  huggingface: "hf_oauth_",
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

/** A model that came after Pi was built. */
const name = fc.stringMatching(/^new-[a-z]{4,12}$/);

const idAt = {
  openrouter: (id: string) => `maker/${id}`,
  huggingface: (id: string) => `maker/${id}`,
};

type Listed = ReadonlyArray<
  readonly [id: string, fits: boolean, isGift: boolean]
>;

/** How each provider lists its models. */
const listed = {
  openrouter: (all: Listed) => ({
    data: all.map(([id, fits, isGift]) => ({
      ...{ id: idAt.openrouter(id), name: id },
      supported_parameters: fits ? ["tools"] : ["seed"],
      architecture: { output_modalities: ["text"] },
      pricing: { prompt: isGift ? "0" : "0.0001", completion: "0" },
    })),
  }),
  huggingface: (all: Listed) => ({
    data: all.map(([id, fits]) => ({
      id: idAt.huggingface(id),
      providers: [{ status: "live", supports_tools: fits }],
    })),
  }),
};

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

describe("a model at a provider", () => {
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
          expect(events.at(-1)).toMatchObject({ _tag: "Said", text });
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
              await Effect.runPromiseExit(OwnKey.models(model)),
            ];
            expect(JSON.stringify(exits)).not.toContain(key);
            expect(String(model.key)).not.toContain(key);
            expect(asked.length).toBeGreaterThan(1);
            for (const { address, headers, body } of asked) {
              expect(hosts[model.provider]).toContain(address.host);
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

  it.each([
    ["refused", refusal(401)],
    ["refused", refusal(403)],
    ["broken", refusal(400)],
    ["unpaid", refusal(402)],
    ["missing", refusal(404)],
    ["tooLong", refusal(413)],
    [
      "tooLong",
      refusal(400, {
        error: { message: "This endpoint's maximum context length is 8192" },
      }),
    ],
    ["busy", refusal(429)],
    ["away", refusal(500)],
    ["away", undefined],
  ] as const)(
    "says why it can't: %s",
    async (reason, answer) => {
      await fc.assert(
        fc.asyncProperty(own, async (model) => {
          provider(answer ? [answer] : []);
          const listed = await Effect.runPromise(
            Effect.flip(OwnKey.models(model)),
          );
          expect(listed.reason).toBe(reason);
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

  it(
    "sends a picture to a model that sees, and to no other",
    () =>
      fc.assert(
        fc.asyncProperty(own, fc.boolean(), async (model, seesPictures) => {
          const look = { tool: "look", input: {} };
          const asked = provider([
            () =>
              sent[model.provider]({ text: "", calls: [look] }, signature(0)),
            () => sent[model.provider]({ text: "ok", calls: [] }, signature(1)),
          ]);
          const shown = (data: string) => [{ data, mimeType: "image/png" }];
          await Effect.runPromise(
            Effect.gen(function* () {
              const made = yield* Conversation.make({
                ...{ model: { ...model, seesPictures }, instructions: "Edit." },
                tools: [
                  {
                    ...{ name: "look", description: "Looks" },
                    inputSchema: { type: "object", properties: {} },
                    run: () =>
                      Effect.succeed({ text: "", pictures: shown("c2Vlbg==") }),
                  },
                ],
              });
              yield* Stream.runDrain(
                made.ask({
                  ...{ text: "Like this", situation: "light 0" },
                  pictures: shown("YWRkZWQ="),
                }),
              );
            }).pipe(Effect.scoped),
          );
          const body = asked.at(-1)?.body ?? "";
          expect(body.includes("YWRkZWQ=")).toBe(seesPictures);
          expect(body.includes("c2Vlbg==")).toBe(seesPictures);
        }),
        { numRuns: 20 },
      ),
    60_000,
  );

  it("says which models see pictures, where the provider does", () =>
    fc.assert(
      fc.asyncProperty(
        own,
        fc.option(fc.subarray(["text", "image", "file"])),
        async (model, modalities) => {
          const { data } = listed[model.provider]([["new-one", true, false]]);
          const architecture = {
            output_modalities: ["text"],
            ...(modalities && { input_modalities: modalities }),
          };
          provider([
            () =>
              Response.json({
                data: data.map((one) => ({ ...one, architecture })),
              }),
          ]);
          const offered = await Effect.runPromise(OwnKey.models(model));
          expect(offered.at(-1)?.seesPictures).toBe(
            modalities?.includes("image"),
          );
        },
      ),
    ));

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
        fc.constantFrom("", "sk-ant-api03-", "hf_"),
        fc.stringMatching(/^[\w-]{30,60}$/),
        (start, rest) => {
          const wrong = {
            ...{ provider: "openrouter", model: "openrouter/free" },
            key: `${start}${rest}`,
          };
          expect(read(wrong)).toMatchObject({ _tag: "None" });
        },
      ),
    );
  });

  it(
    "finds the models that take tools, and asks them though Pi knows none",
    () =>
      fc.assert(
        fc.asyncProperty(
          own,
          fc.uniqueArray(fc.tuple(name, fc.boolean(), fc.boolean()), {
            ...{ minLength: 1, maxLength: 6, selector: ([id]) => id },
          }),
          async (model, all) => {
            provider([() => Response.json(listed[model.provider](all))]);
            const right = all
              .filter(([, fits]) => fits)
              .map(([id]) => idAt[model.provider](id));
            const exit = await Effect.runPromiseExit(OwnKey.models(model));
            expect(exit._tag).toBe(right.length === 0 ? "Failure" : "Success");
            if (right.length === 0) return;
            const offered = await Effect.runPromise(OwnKey.models(model));
            // The one that chooses among the free ones is always there.
            const isRouted = model.provider === "openrouter";
            if (isRouted) expect(offered[0]?.id).toBe("openrouter/free");
            const found = isRouted ? offered.slice(1) : offered;
            expect(found.map(({ id }) => id)).toEqual(right);
            for (const { id, isFree = false } of found) {
              const [, , isGift] = all.find(([one]) => id.endsWith(one)) ?? [];
              expect(isFree).toBe(model.provider === "openrouter" && isGift);
            }
            const asked = provider([
              () =>
                sent[model.provider]({ text: "ok", calls: [] }, signature(0)),
            ]);
            const [first = ""] = right;
            await Effect.runPromise(
              ask({ ...model, model: first }, [], ["Brighter"]),
            );
            expect(asked).toHaveLength(1);
            expect((asked[0]?.address.href ?? "") + asked[0]?.body).toContain(
              first,
            );
          },
        ),
        { numRuns: 40 },
      ),
    60_000,
  );

  it("offers only models that Pi knows", () => {
    const known = {
      openrouter: Object.keys(OPENROUTER_MODELS),
      huggingface: Object.keys(HUGGINGFACE_MODELS),
    };
    for (const id of OwnKey.ProviderId.literals) {
      for (const { id: model } of OwnKey.providers[id].models) {
        expect(known[id]).toContain(model);
      }
    }
  });
});
