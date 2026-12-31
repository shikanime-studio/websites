import type { Access } from "./own-key";
import { Effect, Redacted, Schema } from "effect";
import { Base64 } from "effect/encoding";
import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as PictureModel from "./picture-model";

const key = fc
  .stringMatching(/^[\w-]{30,60}$/)
  .map((text) => `sk-or-v1-${text}`);
const accessOf = (text: string): Access => ({
  provider: "openrouter",
  key: Redacted.make(text),
});

interface Asked {
  readonly address: string;
  readonly headers: Headers;
  readonly body: string;
}

/** The provider, played: it answers with this and keeps what it was sent. */
function provider(answer: () => Response) {
  const asked: Asked[] = [];
  vi.stubGlobal(
    "fetch",
    async (input: string | URL | Request, init?: RequestInit) => {
      const request = new Request(input, init);
      const { url: address, headers } = request;
      asked.push({ address, headers, body: await request.text() });
      return answer();
    },
  );
  return asked;
}

const saying = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

afterEach(() => void vi.unstubAllGlobals());

const bytes = fc.uint8Array({ minLength: 1, maxLength: 200 });
const type = fc.constantFrom("image/png", "image/jpeg", "image/webp");
const picture = fc.record({ bytes, type });
const cost = fc.double({ min: 0, max: 5, noNaN: true });
const wanted = fc.record(
  {
    model: fc.stringMatching(/^[a-z]{3,8}\/[a-z0-9.-]{3,12}$/),
    prompt: fc.string({ minLength: 1 }),
    pictures: fc.array(picture, { minLength: 1, maxLength: 3 }),
    ratio: fc.constantFrom("1:1", "4:3"),
    size: fc.constantFrom("1K", "2K"),
  },
  { requiredKeys: ["model", "prompt", "pictures"] },
);

const Sent = Schema.fromJsonString(
  Schema.Struct({
    model: Schema.String,
    prompt: Schema.String,
    n: Schema.Literal(1),
    aspect_ratio: Schema.optionalKey(Schema.String),
    resolution: Schema.optionalKey(Schema.String),
    input_references: Schema.Array(
      Schema.Struct({
        type: Schema.Literal("image_url"),
        image_url: Schema.Struct({ url: Schema.String }),
      }),
    ),
    provider: Schema.Struct({
      zdr: Schema.Literal(true),
      data_collection: Schema.Literal("deny"),
    }),
  }),
);
const readSent = Schema.decodeUnknownSync(Sent, { onExcessProperty: "error" });

describe("make", () => {
  it("sends what was asked for and nothing else, to who keeps nothing", async () => {
    await fc.assert(
      fc.asyncProperty(
        ...[key, wanted, picture, cost],
        async (secret, asks, made, price) => {
          const asked = provider(() =>
            saying({
              data: [
                {
                  b64_json: Base64.encode(made.bytes),
                  media_type: made.type,
                },
              ],
              usage: { cost: price },
            }),
          );
          const answer = await Effect.runPromise(
            PictureModel.make(accessOf(secret), asks),
          );
          expect(answer).toEqual({ ...made, cost: price });
          expect(asked).toHaveLength(1);
          const { address, headers, body } = asked[0]!;
          expect(address).toBe("https://openrouter.ai/api/v1/images");
          expect(headers.get("authorization")).toBe(`Bearer ${secret}`);
          expect(body).not.toContain(secret);
          const sent = readSent(body);
          expect(sent).toMatchObject({
            model: asks.model,
            prompt: asks.prompt,
          });
          expect(sent.aspect_ratio).toBe(asks.ratio);
          expect(sent.resolution).toBe(asks.size);
          expect(
            sent.input_references.map(({ image_url: at }) => at.url),
          ).toEqual(
            asks.pictures.map(
              (one) => `data:${one.type};base64,${Base64.encode(one.bytes)}`,
            ),
          );
        },
      ),
    );
  });

  const Reasons = [
    [400, "broken"],
    [401, "refused"],
    [402, "unpaid"],
    [403, "refused"],
    [404, "missing"],
    [413, "tooLong"],
    [429, "busy"],
    [502, "away"],
    [529, "away"],
  ] as const;

  it.each(Reasons)(
    "says why a status of %i gives none",
    async (status, why) => {
      await fc.assert(
        fc.asyncProperty(key, wanted, async (secret, asks) => {
          provider(() => saying({ error: { message: secret } }, status));
          const failure = await Effect.runPromise(
            Effect.flip(PictureModel.make(accessOf(secret), asks)),
          );
          expect(failure.reason).toBe(why);
          expect(failure.message).not.toContain(secret);
        }),
        { numRuns: 10 },
      );
    },
  );

  it("takes no answer for a picture that isn't one", async () => {
    await fc.assert(
      fc.asyncProperty(
        ...[key, wanted, fc.json()],
        async (secret, asks, text) => {
          provider(() => new Response(text));
          const failure = await Effect.runPromise(
            Effect.flip(PictureModel.make(accessOf(secret), asks)),
          );
          expect(failure.reason).toBe("unreadable");
        },
      ),
    );
  });

  it("asks nobody else, whose sign-in this isn't", async () => {
    const asked = provider(() => saying({}));
    const access: Access = {
      provider: "huggingface",
      key: Redacted.make(`hf_${"a".repeat(30)}`),
    };
    const failures = await Promise.all(
      [
        PictureModel.models(access).pipe(Effect.asVoid),
        PictureModel.make(access, {
          ...{ model: "a/b", prompt: "c", pictures: [] },
        }).pipe(Effect.asVoid),
      ].map((one) => Effect.runPromise(Effect.flip(one))),
    );
    expect(failures.map(({ reason }) => reason)).toEqual([
      "missing",
      "missing",
    ]);
    expect(asked).toEqual([]);
  });
});

describe("models", () => {
  const ratios = fc.subarray(["1:1", "4:3", "3:4"]);
  const listed = fc.uniqueArray(
    fc.record({
      id: fc.stringMatching(/^[a-z]{3,8}\/[a-z0-9.-]{3,12}$/),
      name: fc.string(),
      takes: fc.boolean(),
      changes: fc.boolean(),
      ratios,
    }),
    { selector: ({ id }) => id },
  );

  it("lists those that can be given a picture", async () => {
    await fc.assert(
      fc.asyncProperty(key, listed, async (secret, all) => {
        provider(() =>
          saying({
            data: all.map((one) => ({
              ...{ id: one.id, name: one.name },
              architecture: {
                input_modalities: one.takes ? ["text", "image"] : ["text"],
              },
              supported_parameters: {
                aspect_ratio: { type: "enum", values: one.ratios },
                seed: { type: "boolean" },
                ...(one.changes && {
                  input_references: { type: "range", min: 0, max: 4 },
                }),
              },
            })),
          }),
        );
        const fit = all.filter(({ takes, changes }) => takes && changes);
        const found = PictureModel.models(accessOf(secret));
        if (fit.length === 0) {
          const { reason } = await Effect.runPromise(Effect.flip(found));
          expect(reason).toBe("unreadable");
          return;
        }
        expect(await Effect.runPromise(found)).toEqual(
          fit.map(({ id, name, ratios }) => ({ id, name, ratios, sizes: [] })),
        );
      }),
    );
  });
});

describe("priceOf", () => {
  const options = { pictures: 2, size: "1K", megapixels: 1 };
  const line = fc.record({
    billable: fc.constantFrom("output_image", "input_image", "input_text"),
    unit: fc.constantFrom("image", "megapixel", "token"),
    cost_usd: cost,
    variant: fc.constantFrom(null, "1K", "2K"),
  });
  const pricing = fc.array(line, { maxLength: 4 });
  const priceFor = (all: ReadonlyArray<readonly object[]>) => {
    provider(() => saying({ endpoints: all.map((one) => ({ pricing: one })) }));
    return Effect.runPromise(
      PictureModel.priceOf(
        accessOf(`sk-or-v1-${"a".repeat(30)}`),
        "maker/one",
        options,
      ),
    );
  };

  it("says no price that isn't known for sure", async () => {
    await fc.assert(
      fc.asyncProperty(pricing, async (lines) => {
        const price = await priceFor([lines]);
        const counted = lines.filter(({ variant }) => variant !== "2K");
        const isKnown =
          counted.some(({ billable }) => billable === "output_image") &&
          counted.every(({ unit }) => unit !== "token");
        expect(price !== null).toBe(isKnown);
      }),
    );
  });

  it("is that of the dearest endpoint, with each picture that is sent", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.tuple(cost, cost), { minLength: 1, maxLength: 4 }),
        async (all) => {
          const price = await priceFor(
            all.map(([out, given]) => [
              { billable: "output_image", unit: "image", cost_usd: out },
              { billable: "input_image", unit: "megapixel", cost_usd: given },
            ]),
          );
          const each = all.map(([out, given]) => out + 2 * given);
          expect(price).toBeCloseTo(Math.max(...each), 9);
        },
      ),
    );
  });
});
