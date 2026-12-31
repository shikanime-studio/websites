import type { Page } from "@playwright/test";
import { test } from "@playwright/test";
import { shoot } from "@shikanime-studio/config/pictures";
import { developmentSite } from "@shikanime-studio/design/ports";
import { Option } from "effect";
import { pathOf, qrCodeOf } from "../../../links/src/lib/qr-code/qr-code";
import {
  addLink,
  chooseHandle,
  planSortie,
  showOnLinks,
} from "../testings/links";
import { enterApp, person } from "../testings/people";

/** The pictures of the news of Links, and of Sorties where both meet. */

const LinksNews = new URL("../../../links/whats-new/", import.meta.url);
const SortiesNews = new URL("../../../sorties/whats-new/", import.meta.url);

const links = developmentSite("links");
const shown = "links.shikanime.studio/mika";

/** Writes the page of everyone where the page of the test stands. */
async function asPublished(page: Page, handle: string) {
  const code = Option.getOrThrow(qrCodeOf(`https://${shown}`));
  await page.evaluate(
    ({ here, shown, path }) => {
      const texts = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_TEXT,
      );
      while (texts.nextNode()) {
        const { currentNode } = texts;
        const text = currentNode.textContent ?? "";
        if (text === here) currentNode.textContent = shown;
      }
      document
        .querySelector('dialog svg[role="img"] path')
        ?.setAttribute("d", path);
    },
    { here: `${new URL(links).host}/${handle}`, shown, path: pathOf(code) },
  );
}

test("a page of links, its QR code, and a sortie on it", async ({
  browser,
}) => {
  test.setTimeout(400_000);
  const mika = await person(browser, {
    name: "Mika",
    viewport: { width: 900, height: 680 },
    deviceScaleFactor: 2,
  });
  const { page } = mika;
  const handle = `mika-${crypto.randomUUID().slice(0, 4)}`;
  await chooseHandle(page, handle);
  await enterApp(mika, "links");
  await addLink(page, "instagram.com/example", "");
  await addLink(page, "example.com", "My photos");

  await enterApp(mika, "sorties");
  await planSortie(page, "Picnic by the river");
  await page
    .getByRole("link", { name: "Show on my Links page" })
    .scrollIntoViewIfNeeded();
  await page.getByRole("textbox", { name: "The link" }).evaluate((field) => {
    const { pathname } = window.location;
    const value = `https://sorties.shikanime.studio${pathname}`;
    if (field instanceof HTMLInputElement) field.value = value;
  });
  await shoot(SortiesNews, page, "links-page");
  await showOnLinks(page);
  await page.waitForLoadState("networkidle");
  await asPublished(page, handle);
  await shoot(LinksNews, page, "own-page");

  await page.getByRole("button", { name: "QR code" }).click();
  await page.getByRole("img", { name: "QR code" }).waitFor();
  await asPublished(page, handle);
  await shoot(LinksNews, page, "qr-code");
});
