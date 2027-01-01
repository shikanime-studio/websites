import type { Call, Message, Turn } from "./model";
import type { Description } from "./tool";
import { Effect, Stream } from "effect";
import { Base64 } from "effect/encoding";
import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as BuiltInModel from "./built-in-model";

const languages = ["en", "ja"];
const name = fc.stringMatching(/^[a-z]{1,8}$/);

const tool = fc.record<Description>({
  name,
  description: fc.string(),
  inputSchema: fc
    .tuple(name, fc.integer(), fc.nat())
    .map(([setting, minimum, more]) => ({
      type: "object",
      properties: {
        [setting]: { type: "number", minimum, maximum: minimum + more },
      },
    })),
});
const call = fc.record<Call>({
  tool: name,
  input: fc.dictionary(name, fc.integer(), { maxKeys: 3 }),
});
const message: fc.Arbitrary<Message> = fc.oneof(
  fc.string().map((text): Message => ({ _tag: "Asked", text })),
  fc
    .tuple(fc.string(), fc.array(call, { maxLength: 3 }))
    .map(([text, calls]): Message => ({ _tag: "Replied", text, calls })),
  fc
    .tuple(name, fc.string(), fc.constantFrom("done", "refused"))
    .map(([by, text, outcome]): Message => ({
      ...{ _tag: "Answered", tool: by, text, outcome },
    })),
);
const turn: fc.Arbitrary<Turn> = fc.record({
  instructions: fc.string(),
  tools: fc.uniqueArray(tool, { maxLength: 4, selector: (one) => one.name }),
  messages: fc.array(message, { maxLength: 6 }),
});

interface Prompt {
  readonly role: string;
  readonly content: string;
}

/** A browser with a model that answers `written`. */
function browser(written: unknown) {
  const told: Array<Prompt> = [];
  const asked: Array<unknown> = [];
  const destroy = vi.fn();
  const prompt = (content: string) => {
    asked.push(content);
    told.push({ role: "user", content });
    return Promise.resolve(written);
  };
  const create = vi.fn(
    ({ initialPrompts }: { initialPrompts: ReadonlyArray<Prompt> }) => {
      told.push(...initialPrompts);
      return Promise.resolve({ prompt, destroy });
    },
  );
  vi.stubGlobal("LanguageModel", {
    availability: () => Promise.resolve("available"),
    create,
  });
  return { create, destroy, told, asked };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the model of the browser", () => {
  const { reply } = BuiltInModel.make({ languages });

  it("is read as it was written, and leaves no session behind", () =>
    fc.assert(
      fc.asyncProperty(
        turn,
        fc.array(call),
        fc.string(),
        async (asked, calls, say) => {
          const { create, destroy } = browser(JSON.stringify({ calls, say }));
          expect(await Effect.runPromise(reply(asked))).toEqual({
            ...{ calls, text: say },
          });
          expect(destroy).toHaveBeenCalledTimes(create.mock.calls.length);
        },
      ),
    ));

  it("is told all that was said, never two in a row by the person", () =>
    fc.assert(
      fc.asyncProperty(turn, async (asked) => {
        const { told } = browser('{"calls":[],"say":""}');
        await Effect.runPromise(reply(asked));
        const [system, ...others] = told;
        const roles = others.map(({ role }) => role).join(" ");
        expect(roles).not.toContain("user user");
        for (const one of asked.tools) {
          expect(system?.content).toContain(`- ${one.name}: `);
        }
        const said = others.map(({ content }) => content).join("\n");
        for (const part of asked.messages) {
          if (part._tag !== "Replied") expect(said).toContain(part.text);
        }
      }),
    ));

  it("is shown pictures as files, and only asks to see when there is one", () =>
    fc.assert(
      fc.asyncProperty(
        fc.array(fc.uint8Array({ minLength: 1, maxLength: 20 }), {
          maxLength: 3,
        }),
        async (all) => {
          const { create, asked } = browser('{"calls":[],"say":""}');
          const sees = BuiltInModel.make({ languages, seesPictures: true });
          const pictures = all.map((bytes) => ({
            ...{ data: Base64.encode(bytes), mimeType: "image/png" },
          }));
          await Effect.runPromise(
            sees.reply({
              ...{ instructions: "", tools: [] },
              messages: [{ _tag: "Asked", text: "Like this", pictures }],
            }),
          );
          const wanted = JSON.stringify(create.mock.calls[0]);
          expect(wanted.includes('"image"')).toBe(all.length > 0);
          const files = asked
            .flatMap((one) => (Array.isArray(one) ? one : []))
            .flatMap(({ content }) => content)
            .flatMap(({ value }) => (value instanceof Blob ? [value] : []));
          const read = await Promise.all(files.map((file) => file.bytes()));
          expect(read.map((one) => [...one])).toEqual(
            all.map((bytes) => [...bytes]),
          );
        },
      ),
    ));

  it("fails, and does not break, on an answer in another form", () =>
    fc.assert(
      fc.asyncProperty(
        fc.oneof(fc.string(), fc.jsonValue(), fc.json()),
        async (written) => {
          browser(written);
          const { reason } = await Effect.runPromise(
            Effect.flip(reply({ instructions: "", tools: [], messages: [] })),
          );
          expect(reason).toBe("unreadable");
        },
      ),
    ));

  it("is missing in a browser without one", async () => {
    const { availability, download } = BuiltInModel;
    expect(await Effect.runPromise(availability({ languages }))).toBe(
      "unavailable",
    );
    const { reason } = await Effect.runPromise(
      Effect.flip(Stream.runDrain(download({ languages }))),
    );
    expect(reason).toBe("missing");
  });

  it("tells how much of it has been downloaded", () =>
    fc.assert(
      fc.asyncProperty(
        fc.array(fc.double({ min: 0, max: 1, noNaN: true })),
        async (parts) => {
          const destroy = vi.fn();
          const create = ({
            monitor,
          }: {
            monitor: (target: EventTarget) => void;
          }) => {
            const target = new EventTarget();
            monitor(target);
            for (const loaded of parts) {
              const event = new Event("downloadprogress");
              target.dispatchEvent(Object.assign(event, { loaded }));
            }
            return Promise.resolve({ destroy });
          };
          vi.stubGlobal("LanguageModel", { create });
          const seen = await Effect.runPromise(
            Stream.runCollect(BuiltInModel.download({ languages })),
          );
          expect([...seen]).toEqual(parts);
          expect(destroy).toHaveBeenCalledOnce();
        },
      ),
    ));
});
