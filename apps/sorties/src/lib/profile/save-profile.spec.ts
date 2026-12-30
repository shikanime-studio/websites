// @vitest-environment node
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { HandleTaken } from "../../rpc/contract";
import * as schema from "../../schema";
import { refusalIn, studio } from "../sortie/sortie-fixture";
import { saveMyProfile } from "./save-profile";

const handle = fc.stringMatching(/^[a-z0-9]{2,8}-page$/);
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
        handle,
        fc.string(),
        fc.boolean(),
        async (slug, bio, acceptRequests) => {
          const mine = { ...profile, slug, bio, acceptRequests };
          expect(refusalIn(await run(saveMyProfile("owner", mine)))).toBeNull();
          expect(
            await db.select().from(schema.photographerProfiles),
          ).toMatchObject([
            {
              slug,
              bio: bio.trim() || null,
              requestPolicy: acceptRequests ? "open" : "closed",
            },
          ]);
        },
      ),
      { numRuns: 30 },
    );
  });

  it("keeps its handle for itself, also in capitals", async () => {
    await fc.assert(
      fc.asyncProperty(handle, async (slug) => {
        const { run } = await studio();
        await run(saveMyProfile("owner", { ...profile, slug }));
        for (const same of [slug, slug.toUpperCase()]) {
          expect(
            refusalIn(
              await run(saveMyProfile("client", { ...profile, slug: same })),
            ),
          ).toEqual(new HandleTaken());
        }
      }),
      { numRuns: 10 },
    );
  });

  it("does not stand in front of a page of the app", async () => {
    const { run } = await studio();
    for (const slug of ["new", "guide", "sorties", "whats-new"]) {
      expect(
        refusalIn(await run(saveMyProfile("owner", { ...profile, slug }))),
      ).toEqual(new HandleTaken());
    }
  });
});
