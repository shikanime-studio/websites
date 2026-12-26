import { cleanup, render } from "@testing-library/react";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { FileIcon } from "./FileIcon";

function iconClass(type: string | undefined) {
  cleanup();
  const { container } = render(<FileIcon type={type} />);
  return container.querySelector("svg")?.getAttribute("class") ?? "";
}

const subtype = fc.stringMatching(/^[a-z0-9][a-z0-9.+-]{0,20}$/);

describe("fileIcon", () => {
  it("uses a question mark when the type is unknown", () => {
    expect(iconClass(undefined)).toContain("file-question-mark");
  });

  it("knows every video and audio format by its family", async () => {
    await fc.assert(
      fc.property(subtype, (name) => {
        expect(iconClass(`video/${name}`)).toContain("file-play");
        expect(iconClass(`audio/${name}`)).toContain("file-headphone");
      }),
    );
  });

  it("picks an icon from the media type", () => {
    expect(iconClass("text/plain")).toContain("file-text");
    expect(iconClass("application/pdf")).toContain("file-text");
    expect(iconClass("text/html")).toContain("file-code");
    expect(iconClass("application/json")).toContain("file-code");
    expect(iconClass("application/zip")).toContain("file-archive");
    expect(iconClass("image/png")).toContain("file-image");
    expect(iconClass("font/woff2")).toMatch(/lucide-file$/);
  });
});
