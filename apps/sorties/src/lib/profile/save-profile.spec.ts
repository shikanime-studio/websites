// @vitest-environment node
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import * as schema from "../../schema";
import { refusalIn, studio } from "../sortie/sortie-fixture";
import { saveMyProfile } from "./save-profile";

const profile = {
  headline: "",
  bio: "",
  location: "",
  instagram: "",
  links: [],
  acceptRequests: true,
};

describe("a photographer's page", () => {
  it("is the last one they saved", async () => {
    const { db, run } = await studio();
    await fc.assert(
      fc.asyncProperty(
        fc.string(),
        fc.boolean(),
        async (bio, acceptRequests) => {
          const mine = { ...profile, bio, acceptRequests };
          expect(refusalIn(await run(saveMyProfile("owner", mine)))).toBeNull();
          expect(
            await db.select().from(schema.photographerProfiles),
          ).toMatchObject([
            {
              bio: bio.trim() || null,
              requestPolicy: acceptRequests ? "open" : "closed",
            },
          ]);
        },
      ),
      { numRuns: 30 },
    );
  });
});
