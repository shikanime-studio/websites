import { expect, test } from "@playwright/test";
import { openFiles, run, signInWithRoom } from "../testings/people";

test("an app that keeps files is listed, with a way to it", async ({
  context,
  page,
  baseURL,
}) => {
  const { person } = await signInWithRoom(context, baseURL);
  await openFiles(page);
  const apps = page.getByRole("link", { name: "Apps", exact: true }).first();
  await apps.click();
  await expect(page.getByText("No app keeps files here yet")).toBeVisible();

  // As Fade would, from its own page.
  const [box, content] = [crypto.randomUUID(), crypto.randomUUID()];
  await run(
    `insert into box (id, person_id, kind, made_with, created_at)
       values ('${box}', '${person}', 'app', 'fade', 0);
     insert into content (id, box_id, size_bytes, created_at)
       values ('${content}', '${box}', 2000000, 0);`,
  );
  await page.reload();
  const listed = page.getByRole("list", { name: "Apps" }).getByRole("listitem");
  await expect(listed).toHaveCount(1);
  await expect(listed).toContainText("Fade");
  await expect(listed).toContainText("MB");
  await expect(listed.getByRole("link", { name: "Open Fade" })).toHaveAttribute(
    "href",
    "https://fade.shikanime.studio",
  );
});
