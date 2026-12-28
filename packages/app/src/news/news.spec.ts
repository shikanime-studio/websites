import { Exit, Schema } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { oneTapApps } from "../one-tap";
import { newsApps, NewsItemSchema } from "./news";

const { path: Path } = NewsItemSchema.fields;

describe("the page that news leads to", () => {
  it("is in the app that tells it, whatever it sends", async () => {
    const tricky = fc
      .array(
        fc.constantFrom("/", "\\", "a", "..", ":", "?", "#", "@", "\t", "%2f"),
        { maxLength: 8 },
      )
      .map((parts) => parts.join(""));
    await fc.assert(
      fc.property(
        fc.oneof(tricky, fc.webUrl(), fc.webPath(), fc.string()),
        fc.webUrl({ withQueryParameters: false }),
        (path, url) => {
          const site = new URL(url).origin;
          const known = Schema.decodeUnknownExit(Path)(path);
          fc.pre(Exit.isSuccess(known));
          expect(new URL(known.value, site).origin).toBe(site);
        },
      ),
    );
  });

  it("can be any page of an app", async () => {
    await fc.assert(
      fc.property(
        fc.webPath().filter((path) => /^\/(?!\/)/.test(path)),
        fc.webQueryParameters(),
        (path, query) => {
          const page = `${path}?${query}`;
          expect(Schema.decodeUnknownSync(Path)(page)).toBe(page);
        },
      ),
    );
  });
});

describe("the apps that have something to tell", () => {
  it("are apps of the studio, by the name people know", () => {
    for (const app of Object.keys(newsApps)) {
      expect(oneTapApps).toHaveProperty(app);
    }
  });
});
