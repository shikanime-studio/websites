import type { WorkerServices } from "./handler";
import * as fc from "fast-check";
import { describe, expect, it, vi } from "vitest";
import { buildTiff } from "../codec/exif-fixture";
import { handleImageRequest } from "./handler";

const Make = 0x010f;
const tiffMadeBy = (make: string) =>
  new File(
    [buildTiff({ littleEndian: true, entries: [{ tag: Make, value: make }] })],
    "photo.tiff",
  );

/** Services whose every method answers with its own name and arguments. */
const recorder = (name: string) =>
  new Proxy(
    {},
    {
      get: (_, method) => async (...args: unknown[]) =>
        [`${name}.${String(method)}`, ...args],
    },
  );
const services = {
  workspace: recorder("workspace"),
  darkroom: recorder("darkroom"),
} as WorkerServices;

const file = new File([], "photo.jpg");
const mimeType = "image/jpeg";
const session = "s";
const target = { getFile: vi.fn(), createWritable: vi.fn() };
const overlays = [
  { modules: { light: { exposure: 1 } }, opacity: 1, mask: { kind: "all" } },
];
const options = { longEdge: 100, histogram: true };

/** What each request must turn into. */
const calls = [
  ["load", { file, mimeType }, ["darkroom.load", file, mimeType]],
  ["unload", { photo: 1 }, ["darkroom.unload", 1]],
  [
    "render",
    { photo: 1, overlays, options },
    ["darkroom.render", 1, overlays, options],
  ],
  ["open", { file, mimeType }, ["workspace.open", file, mimeType]],
  [
    "edit",
    { session, id: "model", value: "X" },
    ["workspace.edit", session, "model", "X"],
  ],
  ["save", { session, target }, ["workspace.save", session, target]],
  ["close", { session, discard: true }, ["workspace.close", session, true]],
] as const;

describe("handleImageRequest", () => {
  it.each(calls)("hands %s to the service for it", async (kind, input, call) => {
    const request = { id: 1, kind, input };
    expect(await handleImageRequest(request, services)).toEqual(call);
    await expect(handleImageRequest(request)).rejects.toThrow(
      `${kind} needs a dedicated worker`,
    );
  });

  it("reads EXIF without any service", async () => {
    const make = fc.string({ unit: "grapheme-ascii", minLength: 1 });
    await fc.assert(
      fc.property(make, async (value) => {
        const input = { file: tiffMadeBy(value), mimeType: "image/tiff" };
        expect(await handleImageRequest({ id: 1, kind: "exif", input })).toEqual(
          // Cameras pad their text with spaces.
          [{ tagId: Make, value: value.trim() }],
        );
      }),
    );
  });

  it("shows the photo itself when a browser can, without a copy", async () => {
    const input = { file, mimeType };
    const output = await handleImageRequest({ id: 1, kind: "preview", input });
    expect((output as { blob: Blob }).blob).toBe(file);
  });

  it("refuses what the protocol does not describe", async () => {
    await expect(
      handleImageRequest({ id: 1, kind: "delete-everything" }, services),
    ).rejects.toThrow("Invalid image worker request");
  });
});
