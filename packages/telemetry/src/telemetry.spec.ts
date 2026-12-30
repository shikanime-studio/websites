import type { WorkerTracing } from "./internal/worker-tracer";
import { Effect, ErrorReporter, Exit, Schema } from "effect";
import * as fc from "fast-check";
import { expect, it, vi } from "vitest";
import { layerWorker } from "./telemetry";

class NameTaken extends Schema.TaggedError<NameTaken>()("NameTaken", {
  name: Schema.String,
}) {}

interface Shown {
  readonly name: string;
  readonly attributes: Record<string, unknown>;
  ended: number;
}

/** What a Worker would have logged and traced while this ran. */
async function watch(effect: Effect.Effect<unknown, unknown>) {
  const lines: { by: string; line: unknown }[] = [];
  const spans: Shown[] = [];
  const tracing: WorkerTracing = {
    startSpan: (name) => {
      const shown: Shown = { name, attributes: {}, ended: 0 };
      spans.push(shown);
      return {
        setAttribute: (key, value) => {
          shown.attributes[key] = value;
        },
        end: () => {
          shown.ended += 1;
        },
      };
    },
  };
  const spies = (["debug", "info", "warn", "error"] as const).map((by) =>
    vi.spyOn(console, by).mockImplementation((line: unknown) => {
      lines.push({ by, line });
    }),
  );
  const exit = await Effect.runPromiseExit(
    Effect.provide(effect, layerWorker({ service: "sorties", tracing })),
  );
  for (const spy of spies) spy.mockRestore();
  return { exit, lines, spans };
}

const names = fc.stringMatching(/^[a-z]{3,8}$/);
const reported = <A, E>(effect: Effect.Effect<A, E>) =>
  Effect.tapCause(effect, ErrorReporter.report);

const levels = [
  ["warn", Effect.logWarning],
  ["error", Effect.logError],
  ["info", Effect.logInfo],
] as const;

it("writes one object for each line, by its level and app", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.constantFrom(...levels),
      names,
      fc.emailAddress(),
      async ([by, log], word, email) => {
        const { lines } = await watch(log(word, new Error(email)));
        expect(lines).toEqual([
          {
            by,
            line: expect.objectContaining({
              level: by,
              message: word,
              "service.name": "sorties",
              "exception.type": "Error",
              "exception.message": "Error: [email]",
            }),
          },
        ]);
        expect(JSON.stringify(lines)).not.toContain(email);
      },
    ),
  );
});

it("follows an error to what caused it", async () => {
  await fc.assert(
    fc.asyncProperty(
      names,
      names,
      fc.emailAddress(),
      async (first, second, email) => {
        const cause = new TypeError(second);
        const question = `${first}\nparams: ${email}`;
        const { lines } = await watch(
          Effect.logError("It broke:", new Error(question, { cause })),
        );
        expect(lines[0]?.line).toMatchObject({
          "exception.message": `Error: ${first}\nparams: [left out]; caused by TypeError: ${second}`,
        });
      },
    ),
  );
});

it("does not take the name in an error for what kind it is", async () => {
  await fc.assert(
    fc.asyncProperty(names, async (name) => {
      const { lines } = await watch(
        reported(Effect.die(new NameTaken({ name }))),
      );
      expect(lines[0]?.line).toMatchObject({ "exception.type": "NameTaken" });
      expect(lines[0]?.line).not.toMatchObject({
        "exception.message": expect.stringContaining(`${name}:`),
      });
    }),
  );
});

it("logs what a call died of once, and not an answer with a type", async () => {
  await fc.assert(
    fc.asyncProperty(names, fc.boolean(), async (name, dies) => {
      const { lines } = await watch(
        reported(
          dies
            ? Effect.die(new Error(name))
            : Effect.fail(new NameTaken({ name })),
        ),
      );
      expect(lines).toHaveLength(dies ? 1 : 0);
      if (dies) {
        expect(lines[0]).toMatchObject({
          by: "error",
          line: { "exception.message": `Error: ${name}` },
        });
      }
    }),
  );
});

it("shows each span once, with how it ended and without private data", async () => {
  await fc.assert(
    fc.asyncProperty(
      names,
      names,
      fc.boolean(),
      async (name, person, fails) => {
        const { exit, lines, spans } = await watch(
          Effect.logInfo("inside").pipe(
            Effect.andThen(
              fails
                ? Effect.fail(new NameTaken({ name: person }))
                : Effect.void,
            ),
            Effect.withSpan(name, {
              attributes: {
                "rpc.method": name,
                "url.full": `https://sorties.test/${person}`,
                "http.request.header.cookie": person,
              },
            }),
          ),
        );
        expect(Exit.isFailure(exit)).toBe(fails);
        expect(spans).toEqual([
          {
            name,
            ended: 1,
            attributes: {
              "rpc.method": name,
              ...(fails && { "error.type": "NameTaken" }),
            },
          },
        ]);
        expect(lines[0]?.line).toMatchObject({
          trace_id: expect.stringMatching(/^[\da-f]{32}$/),
          span_id: expect.stringMatching(/^[\da-f]{16}$/),
        });
      },
    ),
  );
});
