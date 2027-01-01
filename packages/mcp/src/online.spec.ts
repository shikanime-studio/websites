import type { Answer } from "./messages";
import type { Request as Asked } from "./page";
import { assistantHeader } from "@shikanime-studio/sdk/assistants";
import { Effect, Exit } from "effect";
import { Base64 } from "effect/encoding";
import { FetchHttpClient } from "effect/http";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { PageAway, PageFailed } from "./bridge";
import { answerOnce } from "./once";
import { askOnline } from "./online";

/** A program that asks Fade online, with the real answers of its address. */

const site = "https://fade.test";
const question = { tool: "view_photo", input: { photo: "a.jpg" } };

interface Online {
  readonly token?: string | null;
  readonly tab?: (asked: Asked) => Effect.Effect<Answer, PageAway | PageFailed>;
  readonly send?: typeof fetch;
}

const ask = (
  {
    token = "t",
    tab = () => Effect.fail(new PageAway()),
    send = (input, init) => {
      const request = new Request(input, init);
      const by = decodeURIComponent(request.headers.get(assistantHeader) ?? "");
      expect(request.headers.get("authorization")).toBe(`Bearer ${token}`);
      return Effect.runPromise(
        answerOnce(request, {
          ...{ app: "fade", site, by, told: [] },
          ask: (asked) =>
            Effect.flatMap(tab(asked), (answer) =>
              answer._tag === "answer"
                ? Effect.succeed(answer)
                : Effect.fail(new PageFailed({ message: answer.message })),
            ),
        }),
      );
    },
  }: Online,
  by = "Claude",
) =>
  askOnline({
    ...{ siteOfApp: () => site, answer: "200 millis" },
    token: Effect.succeed(token),
  })("fade")({ ...question, by }).pipe(
    Effect.provideService(FetchHttpClient.Fetch, send),
    Effect.exit,
    Effect.runPromise,
  );

describe("asking an app online", () => {
  it("gives what the tab gives, and says who asks", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 30, unit: "grapheme" }),
        fc.dictionary(fc.string(), fc.string()),
        fc.uint8Array({ minLength: 1 }),
        async (by, value, bytes) => {
          const data = Base64.encode(bytes);
          const image = { data, mimeType: "image/jpeg" };
          const heard: Asked[] = [];
          const exit = await ask(
            {
              tab: (asked) => {
                heard.push(asked);
                return Effect.succeed({
                  ...{ _tag: "answer", id: 1, value, image },
                });
              },
            },
            by,
          );
          expect(exit).toEqual(
            Exit.succeed({
              ...{ _tag: "answer", id: 0, image },
              value: JSON.parse(JSON.stringify(value)),
            }),
          );
          expect(heard).toEqual([{ ...question, by }]);
        },
      ),
      { numRuns: 30 },
    );
  });

  it("passes on why the app can't", async () => {
    const message = "No folder is open.";
    const exit = await ask({
      tab: () => Effect.fail(new PageFailed({ message })),
    });
    expect(exit).toEqual(Exit.fail(new PageFailed({ message })));
  });

  it("is nowhere without a tab, a sign-in, a yes or a connection", async () => {
    const away = Exit.fail(new PageAway());
    expect(await ask({})).toEqual(away);
    expect(await ask({ token: null })).toEqual(away);
    const refused = () => Promise.resolve(new Response(null, { status: 401 }));
    expect(await ask({ send: refused })).toEqual(away);
    const offline = () => Promise.reject(new TypeError("offline"));
    expect(await ask({ send: offline })).toEqual(away);
  });

  it("says so when it takes too long, as it may be done all the same", async () => {
    const exit = await ask({ send: () => new Promise(() => {}) });
    expect(JSON.stringify(exit)).toContain("took too long");
  });
});
