import * as fc from "fast-check";
import { expect, it } from "vitest";
import { readNotice } from "./notice";

const origin = "https://app.example";
const notice = fc.record({
  title: fc.string({ minLength: 1 }),
  body: fc.string(),
  tag: fc.string(),
  url: fc.uuid().map((id) => `${origin}/news/${id}`),
});

it("reads a notice as it was sent", async () => {
  await fc.assert(
    fc.property(notice, (sent) => {
      expect(readNotice(JSON.stringify(sent), origin)).toEqual(sent);
    }),
  );
});

it("takes nothing else for one, nor one that leads to another site", async () => {
  await fc.assert(
    fc.property(
      fc.oneof(
        fc.string(),
        fc.json(),
        fc
          .tuple(
            notice,
            fc.constantFrom("title", "body", "tag", "url"),
            fc.oneof(fc.integer(), fc.constant(undefined), fc.constant(null)),
          )
          .map(([sent, key, bad]) => JSON.stringify({ ...sent, [key]: bad })),
        fc
          .tuple(notice, fc.webUrl())
          .map(([sent, url]) => JSON.stringify({ ...sent, url })),
      ),
      (pushed) => {
        expect(readNotice(pushed, origin)).toBeNull();
      },
    ),
  );
});
