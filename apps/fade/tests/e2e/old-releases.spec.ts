import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import * as fc from "fast-check";
import {
  fixture,
  openFolder,
  photo,
  slider,
  versions,
} from "../testings/folder";

/** What Fade kept of each export before, which is now with the photos. */

const [first, second] = ["_DSC0385.JPG", "_DSC0455.JPG"].map(fixture) as [
  ReturnType<typeof fixture>,
  ReturnType<typeof fixture>,
];

const release = fc.record({
  number: fc.integer({ min: 1, max: 99 }),
  name: fc.stringMatching(/^[A-Z][a-z]{3,9}$/),
  exposure: fc.integer({ min: 2, max: 20 }).map((steps) => steps / 10),
});

/** Leaves a release of the open project, as Fade did before. */
const leaveRelease = (
  page: Page,
  {
    number,
    name,
    exposure,
  }: { number: number; name: string; exposure: number },
) =>
  page.evaluate(
    async ([number, name, exposure]) => {
      const done = <A>(request: IDBRequest<A>) =>
        new Promise<A>((resolve, reject) => {
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        });
      const projects = await done(indexedDB.open("fade-projects", 1));
      const [project] = (await done(
        projects.transaction("projects").objectStore("projects").getAll(),
      )) as [{ id: string; photos: { id: string }[] }];
      projects.close();
      const graph = [
        {
          ...{ id: "global", name: "Global", visible: true, opacity: 1 },
          ...{ mask: { kind: "all" }, modules: { light: { exposure } } },
        },
      ];
      const opening = indexedDB.open("fade-releases", 1);
      opening.onupgradeneeded = () =>
        opening.result.createObjectStore("releases");
      const releases = await done(opening);
      const kept = {
        ...{ format: 1, id: "old", project: project.id, number, name },
        ...{ createdAt: 1, exports: [{ type: "image/jpeg", quality: 0.9 }] },
        photos: [...project.photos.map(({ id }) => id), "gone"].map((id) => ({
          ...{ id, name: id, graph },
        })),
      };
      await done(
        releases
          .transaction("releases", "readwrite")
          .objectStore("releases")
          .put(kept, `${project.id}/${String(number).padStart(8, "0")}`),
      );
      releases.close();
    },
    [number, name, exposure] as const,
  );

test("an old release is a pinned version of each of its photos", async ({
  page,
}) => {
  const old = await generated("An old release", release);
  await openFolder(page, [first, second]);
  const before = await slider(page, "Exposure").getAttribute("aria-valuenow");
  await leaveRelease(page, old);
  await page.reload();
  const pinned = page
    .getByRole("list", { name: "Pinned versions" })
    .getByRole("listitem")
    // Each holds a list of what changed in it.
    .filter({ has: page.getByRole("button", { name: /^Unpin/ }) });
  await expect(pinned).toHaveCount(1, { timeout: 30_000 });
  await expect(pinned).toContainText(`Release ${old.number}`);
  await expect(pinned).toContainText(old.name);
  // Nothing else changed for who had other edits by now.
  await expect(slider(page, "Exposure")).toHaveAttribute(
    ...(["aria-valuenow", before!] as const),
  );
  await expect(versions(page)).toHaveCount(1);
  await pinned
    .getByRole("button", { name: /^Release/ })
    .first()
    .click();
  await expect(slider(page, "Exposure")).toHaveAttribute(
    ...(["aria-valuenow", String(old.exposure)] as const),
  );

  // It is done once: a version that is unpinned stays so.
  await pinned.getByRole("button", { name: /^Unpin/ }).click();
  await page.reload();
  await expect(photo(page, first.name)).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(photo(page, second.name)).toBeVisible();
  await expect(pinned).toHaveCount(1);
  await page.keyboard.press("ArrowLeft");
  await expect(photo(page, first.name)).toBeVisible();
  await expect(pinned).toHaveCount(0);
});
