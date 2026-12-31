import { Effect } from "effect";
import * as fc from "fast-check";
import { expect, it, vi } from "vitest";
import { takeFailure } from "./browser-failures";
import { layerWorker } from "./telemetry";
import { tracingInMemory } from "./testings/tracing-in-memory";

const Firefox =
  "Mozilla/5.0 (Android 15; Mobile; rv:140.0) Gecko/140.0 Firefox/140.0";
const page = "https://app.test/api/failures";

const telemetry = layerWorker({
  service: "sorties",
  tracing: tracingInMemory().tracing,
});

async function send(
  body: string,
  headers: Record<string, string> = { "sec-fetch-site": "same-origin" },
) {
  const spy = vi.spyOn(console, "error").mockImplementation(() => {});
  const request = new Request(page, {
    ...{ method: "POST", body },
    headers: { "user-agent": Firefox, ...headers },
  });
  const { status } = await Effect.runPromise(
    Effect.provide(takeFailure(request), telemetry),
  );
  const lines = spy.mock.calls.map(([line]: unknown[]) => line);
  spy.mockRestore();
  return { status, lines };
}

const kind = fc.stringMatching(/^[A-Z][a-z]{2,20}$/);
const places = fc.array(
  fc
    .tuple(fc.stringMatching(/^[a-z]{1,8}$/), fc.nat(1e6), fc.nat(1e6))
    .map(
      ([file, row, column]) => `${file} ${file}-DwBN6zxQ.js:${row}:${column}`,
    ),
  { maxLength: 10 },
);

/** As JavaScript writes a place in a stack. */
const frameOf = (place: string): string =>
  place.replace(/^(\S+) (.+)$/, "    at $1 ($2)");

it("logs the kind, the places and the browser", async () => {
  await fc.assert(
    fc.asyncProperty(kind, places, async (kind, places) => {
      const { status, lines } = await send(JSON.stringify({ kind, places }));
      expect(status).toBe(204);
      expect(lines).toEqual([
        {
          level: "error",
          message: `Something failed in a browser (${kind})`,
          "service.name": "sorties",
          trace_id: expect.any(String),
          span_id: expect.any(String),
          "exception.type": kind,
          "exception.message": kind,
          "exception.stacktrace": [kind, ...places.map(frameOf)].join("\n"),
          "user_agent.name": "Firefox",
          "user_agent.version": "140",
          "user_agent.os.name": "Android",
        },
      ]);
    }),
  );
});

it("writes nothing down that has another shape", async () => {
  const some = fc.oneof(
    fc.string(),
    fc.json(),
    fc
      .record({ kind: fc.emailAddress(), places })
      .map((v) => JSON.stringify(v)),
    fc
      .record({ kind, places: fc.array(fc.webUrl(), { minLength: 1 }) })
      .map((v) => JSON.stringify(v)),
    fc.constant("x".repeat(5000)),
  );
  await fc.assert(
    fc.asyncProperty(some, async (body) => {
      const { status, lines } = await send(body);
      expect([400, 413]).toContain(status);
      expect(lines).toEqual([]);
    }),
  );
});

it("takes them only from the app's own pages", async () => {
  const body = JSON.stringify({ kind: "TypeError", places: [] });
  const own = { origin: "https://app.test" };
  expect((await send(body, own)).status).toBe(204);
  const others: Record<string, string>[] = [
    {},
    { "sec-fetch-site": "cross-site" },
    { "sec-fetch-site": "same-site", origin: "https://other.test" },
  ];
  for (const headers of others) {
    expect(await send(body, headers)).toEqual({ status: 403, lines: [] });
  }
});
