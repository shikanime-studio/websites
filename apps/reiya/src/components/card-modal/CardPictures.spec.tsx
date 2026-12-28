import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import { messagesOf } from "@shikanime-studio/design/i18n";
import { cleanup, render, screen } from "@testing-library/react";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { catalogs } from "../../i18n/messages";
import { CardPictures } from "./CardPictures";

const title = fc.stringMatching(/^[a-z]{1,20}$/);
const images = fc.uniqueArray(
  fc.record({
    src: fc.webUrl(),
    width: fc.integer({ min: 1, max: 4000 }),
    height: fc.integer({ min: 1, max: 4000 }),
  }),
  { selector: ({ src }) => src, maxLength: 5 },
);

describe("the pictures of an opened card", () => {
  it("are all there, or its name in their place", async () => {
    await fc.assert(
      fc.property(title, images, (title, images) => {
        render(
          <InternationalizationProvider
            locale="en"
            messages={messagesOf(catalogs)}
          >
            <CardPictures card={{ title, images }} />
          </InternationalizationProvider>,
        );
        expect(screen.getAllByRole("img", { name: title })).toHaveLength(
          Math.max(images.length, 1),
        );
        cleanup();
      }),
    );
  });
});
