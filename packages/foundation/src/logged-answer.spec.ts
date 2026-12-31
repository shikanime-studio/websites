// @vitest-environment node
import { notFound, redirect } from "@tanstack/react-router";
import { Logger } from "effect";
import * as fc from "fast-check";
import { expect, it } from "vitest";
import { loggedAnswer } from "./logged-answer";

const request = (signal: AbortSignal = new AbortController().signal) =>
  new Request("https://app.test/", { signal });

function watch() {
  const logged: unknown[] = [];
  const logger = Logger.make(({ message }) => logged.push(message));
  return { logged, telemetry: Logger.layer([logger]) };
}

it("gives back what is answered", async () => {
  await fc.assert(
    fc.asyncProperty(fc.anything(), async (answer) => {
      const { logged, telemetry } = watch();
      expect(await loggedAnswer(request(), telemetry, () => answer)).toBe(
        answer,
      );
      expect(logged).toEqual([]);
    }),
  );
});

it("logs what is thrown, and says nothing of it to who asks", async () => {
  await fc.assert(
    fc.asyncProperty(fc.string(), async (why) => {
      const { logged, telemetry } = watch();
      const error = new Error(why);
      const answer = await loggedAnswer(request(), telemetry, () => {
        throw error;
      });
      expect(answer).toMatchObject({ status: 500, body: null });
      expect(logged).toEqual([["A request was not answered", error]]);
    }),
  );
});

it("says in the reader's language that there is no capacity left", async () => {
  const error = new Error("Failed query", {
    cause: new Error("D1's free tier daily row write limit"),
  });
  const ask = (headers: Record<string, string>) =>
    loggedAnswer(
      new Request("https://app.test/", { headers }),
      watch().telemetry,
      () => {
        throw error;
      },
    );
  const page = await ask({ accept: "text/html", "accept-language": "fr" });
  expect(page.status).toBe(503);
  expect(await page.text()).toBe(
    "Le service est saturé. Il fonctionnera de nouveau à 00:00. (UTC)",
  );
  const program = await ask({});
  expect(program.status).toBe(503);
  expect(await program.json()).toMatchObject({ _tag: "OutOfCapacity" });
});

const answers = {
  "a response": new Response(null, { status: 404 }),
  "a redirect": redirect({ to: "/" }),
  "a page that is not there": notFound(),
};

it.each(Object.entries(answers))("lets %s through", async (_, thrown) => {
  const { logged, telemetry } = watch();
  const answer = loggedAnswer(request(), telemetry, () => {
    throw thrown;
  });
  await expect(answer).rejects.toBe(thrown);
  expect(logged).toEqual([]);
});

it("does not log that someone left", async () => {
  const { logged, telemetry } = watch();
  const gone = new Error("gone");
  const answer = loggedAnswer(request(AbortSignal.abort()), telemetry, () =>
    Promise.reject(gone),
  );
  await expect(answer).rejects.toBe(gone);
  expect(logged).toEqual([]);
});
