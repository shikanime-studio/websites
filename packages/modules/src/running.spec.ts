import type { Scope } from "effect";
import type { Primitives } from "./primitives";
import type { Options, Running } from "./running";
import { Effect, Fiber, Ref, Stream } from "effect";
import { describe, expect, it } from "vitest";
import { NotDone } from "./primitives";
import { make } from "./running";
import { Example } from "./writing";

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
