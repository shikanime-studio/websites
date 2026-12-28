import { Effect } from "effect";
import * as fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import { decide } from "./consent";

const origin = "https://accounts.shikanime.studio";
const search = fc
  .webQueryParameters()
  .filter((query) => query !== "")
  .map((query) => `?${query}`);

/** Answers as the provider would, and keeps what it was sent. */
function provider(answer: Response) {
  const asked = vi.fn<typeof fetch>(async () => answer.clone());
  vi.stubGlobal("fetch", asked);
  return asked;
}

const outcome = (accept: boolean, from: string) =>
  Effect.runPromise(Effect.result(decide(accept, { search: from, origin })));

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("the answer to an app that asks for an account", () => {
  it("forwards the request untouched, and leads where the provider says", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.boolean(),
        search,
        fc
          .oneof(fc.webUrl(), fc.webPath())
          .filter((url) => URL.canParse(url, origin)),
        async (accept, from, url) => {
          const asked = provider(Response.json({ redirect: true, url }));
          expect(await outcome(accept, from)).toMatchObject({
            _tag: "Success",
            success: new URL(url, origin).toString(),
          });
          const [, sent] = asked.mock.calls[0] ?? [];
          expect(JSON.parse(String(sent?.body))).toEqual({
            accept,
            oauth_query: from.slice(1),
          });
        },
      ),
    );
  });

  it("goes nowhere on any other answer", async () => {
    const wrong = fc.oneof(
      fc
        .constantFrom(
          "javascript:alert(1)",
          "data:text/html,hi",
          "app://back",
          "//",
        )
        .map((url) => Response.json({ redirect: true, url })),
      fc
        .jsonValue()
        .filter((body) => !JSON.stringify(body).includes("redirect"))
        .map((body) => Response.json(body)),
      fc
        .tuple(fc.integer({ min: 400, max: 599 }), fc.webUrl())
        .map(([status, url]) =>
          Response.json({ redirect: true, url }, { status }),
        ),
      fc.constant(new Response("not JSON")),
    );
    await fc.assert(
      fc.asyncProperty(
        fc.boolean(),
        search,
        wrong,
        async (accept, from, answer) => {
          provider(answer);
          expect(await outcome(accept, from)).toMatchObject({
            _tag: "Failure",
          });
        },
      ),
    );
  });

  it("asks nothing without a request to answer", async () => {
    for (const from of ["", "?"]) {
      const asked = provider(Response.json({}));
      expect(await outcome(true, from)).toMatchObject({ _tag: "Failure" });
      expect(asked).not.toHaveBeenCalled();
    }
  });
});
