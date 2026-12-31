import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import { messagesOf } from "@shikanime-studio/design/i18n";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import { catalogs } from "../../i18n/messages";
import { CardPictures } from "./CardPictures";

const title = fc.stringMatching(/^[a-z]{1,20}$/);
const images = fc.uniqueArray(
  fc.record({
    // Of the test itself, as a browser asks for them.
    src: fc.uuid().map((name) => `/${name}.png`),
    width: fc.integer({ min: 1, max: 4000 }),
    height: fc.integer({ min: 1, max: 4000 }),
  }),
  { selector: ({ src }) => src, maxLength: 5 },
);

describe("the pictures of an opened card", () => {
  it("are all there, or its name in their place", async () => {
    await fc.assert(
      fc.asyncProperty(title, images, async (title, images) => {
        await cleanup();
        const { getByRole } = await render(
          <InternationalizationProvider
            locale="en"
            messages={messagesOf(catalogs)}
          >
            <CardPictures card={{ title, images }} />
          </InternationalizationProvider>,
        );
        expect(
          getByRole("img", { name: title, exact: true }).all(),
        ).toHaveLength(Math.max(images.length, 1));
      }),
    );
  });
});
