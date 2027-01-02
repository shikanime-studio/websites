import type { Scope } from "effect";
import type { Primitives } from "./primitives";
import type { Options, Running } from "./running";
import { Effect, Fiber, Ref, Stream } from "effect";
import { describe, expect, it } from "vitest";
import { NotDone } from "./primitives";
import { make } from "./running";
import { Example, ToolExample } from "./writing";

/** One pixel of each brightness, so that their mean is known. */
const pixels = {
  width: 2,
  height: 1,
  data: new Uint8ClampedArray([10, 10, 10, 255, 30, 30, 30, 255]),
};

const primitives: Primitives = {
  look: Effect.succeed(pixels),
  know: Effect.succeed({ name: "one.arw", stars: 3 }),
  edit: () => Effect.void,
  send: () => Effect.fail(new NotDone({ message: "offline" })),
  kept: Effect.succeed({}),
  keep: () => Effect.void,
};

const options: Options = {
  primitives,
  kept: () => [],
  ask: () => Effect.succeed("once"),
  beat: "50 millis",
  patience: "2 seconds",
  within: "2 seconds",
};

/** What the text in the panel says once it starts like this. */
const textOf = ({ panel }: Running, start: string) =>
  panel.pipe(
    Stream.flatMap((blocks) => Stream.fromIterable(blocks)),
    Stream.filter(
      (block) => block._tag === "text" && block.words.startsWith(start),
    ),
    Stream.runHead,
    Effect.flatMap(Effect.fromOption),
    Effect.map((block) => ("words" in block ? block.words : "")),
  );

const run = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const moduleOf = (body: string, needs: readonly string[] = []) =>
  `define({ id: "trial", label: "Trial", needs: ${JSON.stringify(needs)},
    async start(fade) { ${body} } });`;

const Brightness = moduleOf(
  `const say = (text) => fade.show([
     { text },
     { button: "Measure", needs: "look", press: async () => {
       const { data } = await fade.look();
       class Mean { #sum = 0; add(x) { this.#sum += x; } of(n) { return this.#sum / n; } }
       const mean = new Mean();
       for (let i = 0; i < data.length; i += 4) mean.add(data[i]);
       await say("Mean " + mean.of(data.length / 4));
     } },
   ]);
   await say("Ready");`,
  ["look"],
);

const pressed = { _tag: "pressed", id: "c1" } as const;

describe("a module in the seal", () => {
  it("says at once that code is no module", () =>
    run(
      Effect.gen(function* () {
        const stopped = yield* Effect.flip(
          make("const a = 1; // end", options),
        );
        expect(stopped.reason).toBe("broken");
        expect(stopped.message).toContain("never calls define");
      }),
    ));

  it("runs the example that models get", () =>
    run(
      Effect.gen(function* () {
        const running = yield* make(Example, options);
        yield* running.start;
        const panel = yield* running.panel.pipe(
          Stream.filter((blocks) => blocks.length > 0),
          Stream.runHead,
          Effect.flatMap(Effect.fromOption),
        );
        expect(panel.map(({ _tag }) => _tag)).toEqual([
          ...["text", "slider", "button", "button"],
        ]);
      }),
    ));

  it("does nothing before it is started, then shows what it found", () =>
    run(
      Effect.gen(function* () {
        const asked = yield* Ref.make(0);
        const running = yield* make(Brightness, {
          ...options,
          ask: ({ capability }) => {
            expect(capability).toEqual({ _tag: "look" });
            return Effect.as(
              Ref.update(asked, (count) => count + 1),
              "once",
            );
          },
        });
        expect(running.declaration).toEqual({
          ...{ id: "trial", label: "Trial", needs: [{ _tag: "look" }] },
        });
        expect(yield* Stream.runHead(running.panel)).toMatchObject({
          value: [],
        });
        yield* running.start;
        yield* textOf(running, "Ready");
        // It said that it needs the photo, which alone asks nothing.
        expect(yield* Ref.get(asked)).toBe(0);
        yield* running.use(pressed);
        expect(yield* textOf(running, "Mean")).toBe("Mean 20");
        expect(yield* Ref.get(asked)).toBe(1);
      }),
    ));

  it("hears a no as an error that it can handle", () =>
    run(
      Effect.gen(function* () {
        const code = moduleOf(
          `await fade.know().catch(({ reason }) =>
             fade.show([{ text: "Without: " + reason }]));`,
          ["know"],
        );
        const running = yield* make(code, {
          ...options,
          ask: () => Effect.succeed("no"),
        });
        yield* running.start;
        expect(yield* textOf(running, "Without")).toBe("Without: no");
      }),
    ));

  it("never gets what it did not say", () =>
    run(
      Effect.gen(function* () {
        const code = moduleOf(
          `await fade.look().catch(({ reason }) =>
             fade.show([{ text: "Without: " + reason }]));`,
        );
        const running = yield* make(code, {
          ...options,
          ask: () => Effect.die("asked"),
        });
        yield* running.start;
        expect(yield* textOf(running, "Without")).toBe("Without: undeclared");
      }),
    ));

  it("tells what goes wrong in it, and goes on", () =>
    run(
      Effect.gen(function* () {
        const code = moduleOf(
          `await fade.show([{ text: "Ready" },
             { button: "Break", press: () => { throw new Error("oh no"); } }]);`,
        );
        const running = yield* make(code, options);
        const trouble = yield* Effect.forkChild(
          Stream.runHead(running.troubles),
        );
        yield* running.start;
        yield* textOf(running, "Ready");
        yield* running.use(pressed);
        expect(yield* Fiber.join(trouble)).toMatchObject({ value: "oh no" });
      }),
    ));

  const toolOf = (run: string, more = "") =>
    `define({ id: "trial", label: "Trial", needs: ["edit"],
      tools: [{ name: "do_it", hint: "Does it",
        takes: { much: { min: 0, max: 1 }, how: { choices: ["a", "b"] } },
        run: async (fade, { much, how }) => { ${run} } }], ${more} });`;
  const input = { much: 0.5, how: "b" };
  const started = (code: string, more: Partial<Options> = {}) =>
    Effect.tap(make(code, { ...options, ...more }), ({ start }) => start);

  it("has a tool answer with what it was given", () =>
    run(
      Effect.gen(function* () {
        const code = toolOf("return { twice: much * 2, how };");
        const running = yield* started(code);
        yield* running.ready;
        expect(running.declaration.tools).toHaveLength(1);
        expect(yield* running.call("do_it", input)).toEqual({
          ...{ twice: 1, how: "b" },
        });
      }),
    ));

  it.each([
    [
      "an input that it does not take",
      "return 1;",
      { much: 2, how: "a" },
      "input",
    ],
    [
      "an input with more in it",
      "return 1;",
      { ...input, photo: "a" },
      "input",
    ],
    ["an error of its code", 'throw new Error("no");', input, "failed"],
    ["what is no JSON", "return () => 1;", input, "failed"],
    ["one that never ends", "await new Promise(() => {});", input, "late"],
  ])("gives no answer for %s", (_, body, given, reason) =>
    run(
      Effect.gen(function* () {
        const running = yield* started(toolOf(body), { within: "200 millis" });
        expect(yield* Effect.flip(running.call("do_it", given))).toMatchObject({
          reason,
        });
      }),
    ),
  );

  it("runs the example of a tool that models get", () =>
    run(
      Effect.gen(function* () {
        const edits = yield* Ref.make<unknown>(null);
        const running = yield* started(ToolExample, {
          primitives: {
            ...primitives,
            edit: (settings) => Ref.set(edits, settings),
          },
        });
        const dark = yield* running.call("even_light", { brightness: 0 });
        const bright = yield* running.call("even_light", { brightness: 1 });
        expect(dark).toMatchObject({ exposure: expect.any(Number) });
        expect(bright).toEqual({ exposure: 3 });
        expect(yield* Ref.get(edits)).toEqual({ light: bright });
      }),
    ));

  it("edits once for each call, and waits for who is asked", () =>
    run(
      Effect.gen(function* () {
        const edits = yield* Ref.make(0);
        const code = toolOf(`await fade.edit({ light: { exposure: much } });
          return await fade.edit({}).then(() => "twice", ({ _tag }) => _tag);`);
        const running = yield* started(code, {
          within: "300 millis",
          ask: () => Effect.as(Effect.sleep("600 millis"), "always"),
          primitives: {
            ...primitives,
            edit: () => Ref.update(edits, (count) => count + 1),
          },
        });
        for (const count of [1, 2]) {
          expect(yield* running.call("do_it", input)).toBe("NotDone");
          expect(yield* Ref.get(edits)).toBe(count);
        }
      }),
    ));

  it("lets one of the edits through that come at the same moment", () =>
    run(
      Effect.gen(function* () {
        const edits = yield* Ref.make(0);
        const code = toolOf(`const all = [0, 1, 2].map(() => fade.edit({}));
          const ends = await Promise.allSettled(all);
          return ends.filter(({ status }) => status === "fulfilled").length;`);
        const running = yield* started(code, {
          primitives: {
            ...primitives,
            edit: () =>
              Effect.andThen(
                Effect.sleep("50 millis"),
                Ref.update(edits, (count) => count + 1),
              ),
          },
        });
        for (const count of [1, 2]) {
          expect(yield* running.call("do_it", input)).toBe(1);
          expect(yield* Ref.get(edits)).toBe(count);
        }
      }),
    ));

  it("lets a call edit again when its edit came to nothing", () =>
    run(
      Effect.gen(function* () {
        const tries = yield* Ref.make(0);
        const code = toolOf(`await fade.edit({}).catch(() => {});
          return await fade.edit({}).then(() => "done", ({ _tag }) => _tag);`);
        const running = yield* started(code, {
          primitives: {
            ...primitives,
            edit: () =>
              Effect.flatMap(
                Ref.updateAndGet(tries, (count) => count + 1),
                (count) =>
                  count === 1
                    ? Effect.fail(new NotDone({ message: "no photo" }))
                    : Effect.void,
              ),
          },
        });
        expect(yield* running.call("do_it", input)).toBe("done");
      }),
    ));

  it.each([
    ["code that is none", "define({", "broken"],
    ["one that needs what there is not", moduleOf("", ["camera"]), "broken"],
    ["a name that is none", 'define({ id: "a b", label: "" })', "broken"],
    ["one that is stuck at once", "for (;;);", "silent"],
  ])("gives up on %s", (_, code, reason) =>
    run(
      Effect.gen(function* () {
        const quick = { ...options, patience: "300 millis" } as const;
        expect(yield* Effect.flip(make(code, quick))).toMatchObject({ reason });
      }),
    ),
  );

  it("notices one that is stuck", () =>
    run(
      Effect.gen(function* () {
        const quick = { ...options, patience: "300 millis" } as const;
        const running = yield* make(moduleOf("for (;;);"), quick);
        yield* running.start;
        expect(yield* Effect.flip(running.stopped)).toMatchObject({
          reason: "silent",
        });
      }),
    ));
});
