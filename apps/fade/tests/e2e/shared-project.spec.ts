import type { Page } from "@playwright/test";
import type { Project } from "@shikanime-studio/fade-sdk/project";
import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import { FakeDrive, serveProjects } from "./drive";
import { fixture, pageTab, photo, slider, startProject } from "./folder";
import { goToTransfert, serveTransfert } from "./transfert";

/** Photos that people share in a project, on a phone. */

const [first, second] = ["_DSC0385.JPG", "_DSC0455.JPG"] as const;
const outing: Project = {
  ...{ id: "p1", name: "Figure exhibition", role: "editor" },
  owner: { id: "aiko", name: "Aiko" },
};
const finished = "Finished/_DSC0385.jpg";

test.use({ viewport: { width: 390, height: 844 } });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, "showDirectoryPicker");
  });
});

function shared() {
  const drive = new FakeDrive();
  for (const name of [first, second]) {
    drive.put(name, Buffer.from(fixture(name).bytes));
  }
  return drive;
}

/** All its photos the first time, and later the one that was on screen. */
async function open(page: Page) {
  // A new dev server may reload the page in the middle of the first load.
  await expect(async () => {
    await page.goto(`/?shared=${outing.id}`);
    await expect(
      photo(page, first).or(page.getByRole("group", { name: "All photos" })),
    ).toBeVisible({ timeout: 30_000 });
  }).toPass({ timeout: 120_000 });
  await pageTab(page, "Edit").click();
}

const send = (page: Page) =>
  page.getByRole("button", { name: "Send to the project" });
const result = (page: Page) =>
  page.getByRole("status", { name: "Project result" });

test("photos of a shared project open, and go back when they are done", async ({
  context,
  page,
}) => {
  const drive = shared();
  await drive.serve(context);
  await serveProjects(context, () => [outing]);
  // Someone else has finished the same photo.
  drive.put(finished, Buffer.from("theirs"));
  await open(page);

  await pageTab(page, "Export").click();
  await expect(page.getByText("Goes to Figure exhibition")).toBeVisible();
  await send(page).click();
  await expect(result(page)).toContainText("Sent");
  const mine = "Finished/_DSC0385 (2).jpg";
  const before = drive.files.get(mine)!;
  expect(before.subarray(0, 2).toString("hex")).toBe("ffd8");

  await pageTab(page, "Edit").click();
  await page.getByRole("button", { name: "Color", exact: true }).click();
  await page.getByRole("tab", { name: "Light" }).click();
  await slider(page, "Exposure").press("ArrowRight");
  await pageTab(page, "Export").click();
  await expect(result(page)).toContainText(`${first} changed since`);
  await send(page).click();
  await expect.poll(() => drive.files.get(mine)!.equals(before)).toBe(false);
  await expect(result(page)).toContainText("Sent");
  await expect(result(page)).not.toContainText("changed since");
  expect(drive.files.get(finished)!.toString()).toBe("theirs");
  // Edits stay with who made them, and the photos are as they were.
  expect([...drive.files.keys()].sort()).toEqual(
    [first, second, finished, mine].sort(),
  );

  // The same project opens again, and knows what it sent.
  await open(page);
  await pageTab(page, "Export").click();
  await expect(result(page)).toContainText("Sent");
  await page.goto("/");
  await expect(page.getByRole("article")).toHaveCount(1);
});

test("a link to its photos is told to everyone in the project", async ({
  context,
  page,
}) => {
  await shared().serve(context);
  await serveProjects(context, () => [outing]);
  const transfert = await serveTransfert(page);
  const told: string[] = [];
  await page.route(/\/rpc\/?$/, async (route) => {
    told.push(route.request().postData() ?? "");
    await route.fallback();
  });
  await open(page);
  await pageTab(page, "Export").click();
  const { back } = await goToTransfert(page, transfert);
  const { id } = transfert.sendLast();
  await page.goto(back);

  const sent = () => told.find((call) => call.includes("keepRelease"));
  await expect.poll(sent).toContain(`"project":"${outing.id}"`);
  expect(sent()).toContain(`"id":"${id}"`);
  // Nobody is signed in to Fade here, and they learn that it did not work.
  await expect(
    page
      .getByRole("region", { name: "Notifications" })
      .getByText("don't see this link"),
  ).toBeVisible();
});

test("a shared project is chosen from a list, and some only to look at", async ({
  context,
  page,
}) => {
  const drive = shared();
  await drive.serve(context);
  drive.isOpen = false;
  let answer: Parameters<typeof serveProjects>[1] = () => null;
  await serveProjects(context, () => answer());
  const dialog = page.getByRole("dialog", {
    name: "Choose from a shared project",
  });
  await expect(async () => {
    await page.goto("/?new=true");
    await page
      .getByRole("button", { name: "Choose from a shared project" })
      .click({ timeout: 20_000 });
    await expect(dialog).toBeVisible();
  }).toPass({ timeout: 120_000 });
  await expect(dialog).toContainText("Sign in to see the projects");
  answer = () => [{ ...outing, role: "viewer" }];
  await dialog.getByRole("button", { name: "Try again" }).click();
  await dialog.getByRole("button", { name: outing.name }).click();
  // Its files are in Boites, which asks once.
  await expect(dialog).toContainText("Fade needs your permission");
  drive.isOpen = true;
  await dialog.getByRole("button", { name: "Connect Boites" }).click();
  await expect(dialog.getByText("2 files")).toBeVisible();
  await dialog.getByRole("button", { name: "Choose this folder" }).click();
  await expect(dialog).toBeHidden();
  await startProject(page);
  await expect(photo(page, first)).toBeVisible();

  await pageTab(page, "Export").click();
  await expect(page.getByText("but not add files to it")).toBeVisible();
  await expect(send(page)).toBeDisabled();
});

test("someone who left a shared project is told so", async ({
  context,
  page,
}) => {
  await serveProjects(context, () => []);
  await page.goto(`/?shared=${outing.id}`);
  await expect(page.getByText("You are not in this project")).toBeVisible({
    timeout: 60_000,
  });
  await expect(page).toHaveURL(/shared=p1/);
});

test("a project whose files Boites does not open yet asks for it", async ({
  context,
  page,
}) => {
  const drive = shared();
  drive.isOpen = false;
  await drive.serve(context);
  await serveProjects(context, () => [outing]);
  await page.goto(`/?shared=${outing.id}`);
  const connect = page.getByRole("button", { name: "Connect Boites" });
  await expect(connect).toBeVisible({ timeout: 60_000 });
  drive.isOpen = true;
  await connect.click();
  await expect(page.getByRole("group", { name: "All photos" })).toBeVisible({
    timeout: 60_000,
  });
});
