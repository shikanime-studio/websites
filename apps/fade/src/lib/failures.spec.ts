import { Unavailable } from "@shikanime-studio/vfs";
import { Cause } from "effect";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { failureOf } from "./failures";
import { ProjectGone } from "./projects/project-atoms";

const failures = fc.constant(new ProjectGone());

describe("failureOf", () => {
  it("tells what failed, whatever else went wrong next to it", async () => {
    await fc.assert(
      fc.property(failures, fc.array(fc.anything()), (failure, thrown) => {
        const cause = thrown.reduce<Cause.Cause<typeof failure>>(
          (all, one) => Cause.combine(all, Cause.die(one)),
          Cause.fail(failure),
        );
        expect(failureOf(cause)).toBe(failureOf(Cause.fail(failure)));
        expect(failureOf(cause)).not.toBe("failed.defect");
      }),
    );
  });

  it("speaks of the connection only for what is elsewhere", async () => {
    await fc.assert(
      fc.property(fc.string(), (message) => {
        const wordsFor = (where?: "browser") =>
          failureOf(
            Cause.fail(new Unavailable({ message, ...(where && { where }) })),
          );
        expect(wordsFor("browser")).toBe("failed.browser");
        expect(wordsFor()).toBe("failed.away");
      }),
    );
  });

  it("says that a mistake of ours is one", async () => {
    await fc.assert(
      fc.property(fc.anything(), (thrown) => {
        expect(failureOf(Cause.die(thrown))).toBe("failed.defect");
      }),
    );
  });
});
