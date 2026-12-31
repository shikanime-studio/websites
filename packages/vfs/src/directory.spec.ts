import { Effect } from "effect";
import { describe, expect, it } from "vitest";
import { makeDirectory } from "./directory";
import { fakeDirectory } from "./testings/directory";
import { describeLaws } from "./testings/laws";

describeLaws(
  "files in a folder of the browser",
  Effect.sync(() => makeDirectory(fakeDirectory())),
);

describe("makeDirectory", () => {
  it.each([
    ["NotAllowedError", "Denied"],
    ["NotFoundError", "NotFound"],
    ["InvalidStateError", "Unavailable"],
  ])("tells %s apart: %s", async (name, tag) => {
    const handle = Object.assign(fakeDirectory(), {
      getFileHandle: async () => {
        throw new DOMException("No", name);
      },
    });
    const error = await Effect.runPromise(
      Effect.flip(makeDirectory(handle).file("a")),
    );
    expect(error._tag).toBe(tag);
  });

  it("says when the disk is full", async () => {
    const handle = Object.assign(fakeDirectory(), {
      getDirectoryHandle: async (_: string, options?: { create: boolean }) => {
        throw new DOMException(
          "No",
          options?.create ? "QuotaExceededError" : "NotFoundError",
        );
      },
    });
    const error = await Effect.runPromise(
      Effect.flip(makeDirectory(handle).makeFolder("", "a")),
    );
    expect(error._tag).toBe("Full");
  });
});
