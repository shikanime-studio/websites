import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { cleanup, render } from "vitest-browser-react";
import { FileIcon } from "./FileIcon";

async function iconClass(type: string | undefined) {
  await cleanup();
  const { container } = await render(<FileIcon type={type} />);
  return container.querySelector("svg")?.getAttribute("class") ?? "";
}

const subtype = fc.stringMatching(/^[a-z0-9][a-z0-9.+-]{0,20}$/);

describe("fileIcon", () => {
  it("uses a question mark when the type is unknown", async () => {
    expect(await iconClass(undefined)).toContain("file-question-mark");
  });

  it("knows every video and audio format by its family", async () => {
    await fc.assert(
      fc.asyncProperty(subtype, async (name) => {
        expect(await iconClass(`video/${name}`)).toContain("file-play");
        expect(await iconClass(`audio/${name}`)).toContain("file-headphone");
      }),
    );
  });

  it("picks an icon from the media type", async () => {
    expect(await iconClass("text/plain")).toContain("file-text");
    expect(await iconClass("application/pdf")).toContain("file-text");
    expect(await iconClass("text/html")).toContain("file-code");
    expect(await iconClass("application/json")).toContain("file-code");
    expect(await iconClass("application/zip")).toContain("file-archive");
    expect(await iconClass("image/png")).toContain("file-image");
    expect(await iconClass("font/woff2")).toMatch(/lucide-file$/);
  });
});
