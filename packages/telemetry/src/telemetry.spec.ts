import type { WorkerTracing } from "./internal/worker-tracer";
import { Effect, ErrorReporter, Exit, Schema, Struct, Tracer } from "effect";
import * as fc from "fast-check";
import { expect, it, vi } from "vitest";
import { layerWorker } from "./telemetry";
import { tracingInMemory } from "./testings/tracing-in-memory";

class NameTaken extends Schema.TaggedError<NameTaken>()("NameTaken", {
  name: Schema.String,
}) {}

/** What a Worker would have logged and traced while this ran. */
async function watch(
  effect: Effect.Effect<unknown, unknown>,
  given?: WorkerTracing,
) {
  const lines: { by: string; line: unknown }[] = [];
  const { spans, request, ...inMemory } = tracingInMemory();
  const tracing = given ?? inMemory.tracing;
  const spies = (["debug", "info", "warn", "error"] as const).map((by) =>
    vi.spyOn(console, by).mockImplementation((line: unknown) => {
      lines.push({ by, line });
    }),
  );
  const exit = await Effect.runPromiseExit(
    Effect.provide(effect, layerWorker({ service: "sorties", tracing })),
  );
  for (const spy of spies) spy.mockRestore();
  return { exit, lines, spans, request, tracing };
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
              message: `${word} (Error)`,
              "service.name": "sorties",
              "exception.type": "Error",
              "exception.message": "[email]",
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
          "exception.message": `${first}\nparams: [left out]; caused by TypeError: ${second}`,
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
          line: { "exception.message": name },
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
            ...spans[0],
            name,
            ended: 1,
            exceptions: [],
            status: "unset",
            attributes: {
              "rpc.method": name,
              ...(fails && { "error.type": "NameTaken" }),
            },
          },
        ]);
        expect(lines[0]?.line).toMatchObject({
          trace_id: spans[0]?.traceId,
          span_id: spans[0]?.spanId,
        });
      },
    ),
  );
});

/** Spans in spans, each by its name and what is in it. */
interface Tree {
  readonly name: string;
  readonly within: readonly Tree[];
}
const { tree: trees } = fc.letrec<{ tree: Tree }>((tie) => ({
  tree: fc.record({
    name: names,
    within: fc.array(tie("tree"), { maxLength: 3 }),
  }),
}));

const inTurn = (tree: Tree): readonly Tree[] => [
  tree,
  ...tree.within.flatMap(inTurn),
];

it("puts what a span asks for below it, also after a wait", async () => {
  await fc.assert(
    fc.asyncProperty(trees, fc.boolean(), async (tree, together) => {
      const { tracing, spans, request } = tracingInMemory();
      const asked: { by: Tree; under: string | undefined }[] = [];
      /** As Cloudflare does by itself for a question to a database. */
      const ask = (by: Tree) =>
        Effect.promise(async () => {
          await Promise.resolve();
          asked.push({ by, under: tracing.getActiveSpan()?.name });
        });
      const run = (of: Tree): Effect.Effect<void> =>
        Effect.yieldNow.pipe(
          Effect.andThen(
            Effect.forEach(of.within, run, {
              concurrency: together ? "unbounded" : 1,
            }),
          ),
          Effect.andThen(ask(of)),
          Effect.withSpan(of.name),
        );
      await Effect.runPromise(
        Effect.provide(run(tree), layerWorker({ service: "sorties", tracing })),
      );
      expect(asked).toHaveLength(inTurn(tree).length);
      for (const { by, under } of asked) expect(under).toBe(by.name);
      const parents = spans.map(({ parentId }) =>
        [request, ...spans].find(({ spanId }) => spanId === parentId),
      );
      expect(parents[0]).toBe(request);
      expect(
        parents
          .slice(1)
          .map((parent) => parent?.name)
          .sort(),
      ).toEqual(
        inTurn(tree)
          .flatMap(({ name, within }) => within.map(() => name))
          .sort(),
      );
      expect(tracing.getActiveSpan()).toBe(request);
    }),
  );
});

it("records in the trace what a call died of, without private data", async () => {
  await fc.assert(
    fc.asyncProperty(names, fc.emailAddress(), async (name, email) => {
      const { spans } = await watch(
        Effect.die(new TypeError(email)).pipe(Effect.withSpan(name)),
      );
      expect(spans).toMatchObject([
        {
          status: "error",
          exceptions: [
            {
              name: "TypeError",
              message: "[email]",
              stack: expect.stringMatching(/^TypeError\n {4}at .+:\d+:\d+\)?/),
            },
          ],
        },
      ]);
    }),
  );
});

it("marks the request of a page that failed, and no other", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.constantFrom(...levels),
      names,
      async ([level, log], word) => {
        const { request } = await watch(log(word, new Error(word)));
        const isWrong = level === "error";
        expect(request.status).toBe(isWrong ? "error" : "unset");
        expect(request.exceptions).toHaveLength(isWrong ? 1 : 0);
      },
    ),
  );
});

it("still logs, and fails nothing, where a runtime knows no active span", async () => {
  await fc.assert(
    fc.asyncProperty(
      fc.constantFrom(...levels),
      names,
      async ([by, log], word) => {
        const { tracing } = tracingInMemory();
        const older = Struct.omit(tracing, ["getActiveSpan"]);
        const { exit, lines } = await watch(
          log(word, new Error(word)).pipe(Effect.withSpan(word)),
          older as WorkerTracing,
        );
        expect(Exit.isSuccess(exit)).toBe(true);
        expect(lines).toMatchObject([{ by, line: { level: by } }]);
      },
    ),
  );
});

const hex = (length: number) =>
  fc
    .string({
      unit: fc.constantFrom(..."0123456789abcdef"),
      minLength: length,
      maxLength: length,
    })
    .filter((id) => /[^0]/.test(id));

it("says which trace called, only by an id, and goes on in its own", async () => {
  await fc.assert(
    fc.asyncProperty(
      names,
      fc.oneof(hex(32), fc.emailAddress()),
      hex(16),
      async (name, traceId, spanId) => {
        const parent = Tracer.externalSpan({ traceId, spanId });
        const { spans } = await watch(
          Effect.currentSpan.pipe(
            Effect.tap((span) => Effect.logInfo(span.traceId)),
            Effect.withSpan(name, { parent }),
          ),
        );
        const isId = !traceId.includes("@");
        expect(spans[0]?.traceId).not.toBe(traceId);
        expect(spans[0]?.attributes).toEqual(
          isId ? { "caller.trace_id": traceId, "caller.span_id": spanId } : {},
        );
      },
    ),
  );
});

it("has ids of its own where Cloudflare gives none", async () => {
  await fc.assert(
    fc.asyncProperty(names, async (name) => {
      const { tracing } = tracingInMemory({ isObserved: false });
      const [span, again] = await Effect.runPromise(
        Effect.all([Effect.currentSpan, Effect.currentSpan]).pipe(
          Effect.withSpan(name),
          Effect.provide(layerWorker({ service: "sorties", tracing })),
          Effect.orDie,
        ),
      );
      expect(span.traceId).toMatch(/^(?=.*[1-9a-f])[\da-f]{32}$/);
      expect(again.spanId).toBe(span.spanId);
    }),
  );
});
