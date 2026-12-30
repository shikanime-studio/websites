import type { Page } from "@playwright/test";
import type { FolderFile } from "./folder";
import { Buffer } from "node:buffer";
import { expect, test } from "@playwright/test";
import { generated } from "@shikanime-studio/config/generated";
import { expectFitForPhone, phone } from "@shikanime-studio/config/phone-page";
import { developmentSite } from "@shikanime-studio/design/ports";
import {
  LinkLocked,
  LinkRpcs,
  linksPath,
} from "@shikanime-studio/sdk/links";
import { LinkGone } from "@shikanime-studio/sdk/sending";
import { Effect, Layer } from "effect";
import { toWebHandler } from "effect/http/HttpEffect";
import { RpcSerialization, RpcServer } from "effect/rpc";
import * as fc from "fast-check";
import { bitmapFile } from "./chart";
import { photo } from "./folder";

/** Photos that someone sent with a link of Transfert, taken in by Fade. */

const site = developmentSite("transfert");
const word = fc.stringMatching(/^[a-z][a-z0-9]{3,8}$/);
const story = fc.record({
  id: fc.stringMatching(/^[a-z0-9]{20}$/),
  other: fc.stringMatching(/^[a-z0-9]{20}$/),
  project: fc.uuid(),
  title: fc.stringMatching(/^[A-Z][a-z]{4,9}$/),
  // The first by its name is the one that shows.
  names: fc
    .uniqueArray(word, { minLength: 3, maxLength: 3 })
    .map((words) => words.sort()),
});

interface FakeLink {
  readonly title: string | null;
  files: readonly FolderFile[];
  isLocked?: boolean;
  /** Files that do not come, by position. */
  lost?: ReadonlySet<number>;
}

/** Transfert, as far as it shows what is behind a link. */
async function serveLinks(page: Page, links: ReadonlyMap<string, FakeLink>) {
  const downloads: string[] = [];
  const allowing = {
    "access-control-allow-origin": new URL(
      test.info().project.use.baseURL ?? "http://localhost:3000",
    ).origin,
    "access-control-allow-credentials": "true",
    "access-control-allow-headers": "content-type",
    "access-control-allow-methods": "GET, POST",
  };
  const handlers = LinkRpcs.toLayer({
    look: ({ id }) => {
      const link = links.get(id);
      if (!link) return Effect.fail(new LinkGone());
      if (link.isLocked) return Effect.fail(new LinkLocked());
      const files = link.files.map(({ name, bytes }, position) => ({
        ...{ position, name, size: bytes.length },
      }));
      return Effect.succeed({ title: link.title, files });
    },
  });
  // Not `answerRpc`, which asks Vite whether the devtools are on.
  const rpc = toWebHandler(
    Effect.gen(function* () {
      const services = yield* Layer.build(
        Layer.merge(handlers, RpcSerialization.layerJson),
      );
      return yield* yield* Effect.provide(
        RpcServer.toHttpEffect(LinkRpcs),
        services,
      );
    }),
  );
  await page.route(`${site}${linksPath}**`, async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") {
      return route.fulfill({ status: 204, headers: allowing });
    }
    const answer = await rpc(
      new Request(request.url(), {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: request.postData(),
      }),
    );
    await route.fulfill({
      status: answer.status,
      headers: { ...allowing, "content-type": "application/json" },
      body: await answer.text(),
    });
  });
  await page.route(`${site}/api/t/**`, async (route) => {
    const [id = "", at = ""] = route.request().url().split("/").slice(-2);
    const link = links.get(id);
    const file = link?.files[Number(at)];
    if (!file || link?.lost?.has(Number(at))) {
      return route.fulfill({ status: 404, headers: allowing });
    }
    downloads.push(`${id}/${at}`);
    await route.fulfill({ headers: allowing, body: Buffer.from(file.bytes) });
  });
  return downloads;
}

const pictures = (names: readonly string[]) =>
  names.map((name) => bitmapFile(`${name}.bmp`, 60, 40, () => [90, 90, 90]));

/** Goes where another app leads, once a new dev server is done compiling. */
const arrive = (page: Page, search: Record<string, string>) =>
  page.goto(`/projects?${new URLSearchParams(search).toString()}`);
const cards = (page: Page) => page.getByRole("article");
const tile = (page: Page, name: string) =>
  page.getByRole("button", { name: `Select ${name}.bmp` });

test("photos of a link become a project, and those of the next one join it", async ({
  page,
}) => {
  const { id, other, project, title, names } = await generated("Link", story);
  const [first, second, third] = names;
  const downloads = await serveLinks(
    page,
    new Map([
      [id, { title, files: pictures([first!, second!]) }],
      [other, { title: null, files: pictures([third!]) }],
    ]),
  );
  await arrive(page, { link: id, shared: project });
  await expect(tile(page, first!)).toBeVisible();
  await expect(tile(page, second!)).toBeVisible();
  expect(downloads.sort()).toEqual([`${id}/0`, `${id}/1`]);

  // Once more, and they are not copied again.
  await arrive(page, { link: id, shared: project });
  await expect(
    photo(page, `${first}.bmp`).or(tile(page, first!)),
  ).toBeVisible();
  expect(downloads).toHaveLength(2);

  await arrive(page, { link: other, shared: project });
  await expect(page).toHaveURL((url) => url.pathname === "/");
  await page.goto("/projects");
  await expect(cards(page)).toHaveCount(1);
  await expect(cards(page)).toContainText(title);
  await expect(cards(page)).toContainText("3 photos");
});

test("a link that can't be taken in says why, and leaves nothing behind", async ({
  page,
}) => {
  const { id, other, title, names } = await generated("Link", story);
  const link: FakeLink = { title, files: pictures(names), isLocked: true };
  await serveLinks(page, new Map([[id, link]]));
  await arrive(page, { link: other });
  await expect(page.getByText("This link has ended")).toBeVisible();

  await arrive(page, { link: id });
  await expect(page.getByText("This link has a password")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Open the link" }),
  ).toHaveAttribute(...(["href", `${site}/t/${id}`] as const));
  link.isLocked = false;
  link.lost = new Set([2]);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("did not send all the photos")).toBeVisible();
  await expect(cards(page)).toHaveCount(0);

  link.lost = new Set();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(tile(page, names[0]!)).toBeVisible();
});

test.describe("on the narrowest phone", () => {
  test.use(phone(320));
  test("why it did not work fits", async ({ page }) => {
    const { id, title } = await generated("Link", story);
    await serveLinks(
      page,
      new Map([[id, { title, files: [], isLocked: true }]]),
    );
    await arrive(page, { link: id });
    await expect(page.getByText("This link has a password")).toBeVisible();
    await expectFitForPhone(page);
  });
});
