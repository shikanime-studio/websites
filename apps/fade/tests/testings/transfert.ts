import type { BrowserContext, Page } from "@playwright/test";
import type { Outcome } from "@shikanime-studio/transfert-sdk/handover";
import { Buffer } from "node:buffer";
import { randomBytes } from "node:crypto";
import { expect } from "@playwright/test";
import { pageScript, scriptPage } from "@shikanime-studio/config/page-script";
import { developmentSite } from "@shikanime-studio/design/ports";
import { transferUrl } from "@shikanime-studio/transfert-sdk/transfer";
import { Schema } from "effect";

const site = developmentSite("transfert");
const entry = new URL("handover-page.ts", import.meta.url);

const Said = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  message: Schema.String,
  back: Schema.String,
  names: Schema.Array(Schema.String),
});
const readSaid = Schema.decodeUnknownSync(Schema.fromJsonString(Said));

export interface Handed extends Omit<typeof Said.Type, "names"> {
  readonly files: readonly { readonly name: string; readonly bytes: Buffer }[];
}

/** Transfert, as far as Fade sees it. */
export interface Transfert {
  /** Whether it answers, has no room, or is not there. */
  state: "here" | "full" | "away";
  /** What was handed over, the first one first. */
  readonly handed: Handed[];
  /** What became of each, by its id. Nobody sent the others yet. */
  readonly outcomes: Map<string, Outcome>;
  /** Makes a link of what was handed over last, and gives its address. */
  readonly sendLast: () => { readonly id: string; readonly url: string };
}

/** Stands in for Transfert, so that a test sees what Fade hands over. */
export async function serveTransfert(
  context: BrowserContext | Page,
): Promise<Transfert> {
  const contents = new Map<string, Buffer>();
  const transfert: Transfert = {
    ...{ state: "here", handed: [], outcomes: new Map() },
    sendLast: () => {
      const last = transfert.handed.at(-1);
      if (!last) throw new Error("Nothing was handed over");
      const id = randomBytes(10).toString("hex");
      transfert.outcomes.set(last.id, {
        ...{ _tag: "Sent", id, count: last.files.length },
        expiresAt: Date.now() + 86_400_000,
      });
      return { id, url: transferUrl(site, id) };
    },
  };
  await context.route(`${site}/**`, async (route) => {
    const request = route.request();
    const [, step, id = "", at] = new URL(request.url()).pathname.split("/");
    if (transfert.state === "away") return route.abort();
    switch (step) {
      case "":
        return route.fulfill(scriptPage("Transfert"));
      case "handover":
        return route.fulfill(scriptPage("Transfert", await pageScript(entry)));
      case "kept": {
        if (transfert.state === "full") return route.fulfill({ status: 507 });
        const body = request.postDataBuffer() ?? Buffer.alloc(0);
        if (at !== undefined) contents.set(`${id}/${at}`, body);
        else {
          const { names, ...said } = readSaid(body.toString("utf8"));
          const files = names.map((name, at) => ({
            name,
            bytes: contents.get(`${said.id}/${String(at)}`)!,
          }));
          transfert.handed.push({ ...said, files });
        }
        return route.fulfill({ json: null });
      }
      case "became":
        return route.fulfill({
          json: transfert.outcomes.get(id) ?? { _tag: "Open" },
        });
      default:
        return route.fallback();
    }
  });
  return transfert;
}

/** Presses the button that leads to Transfert, and waits to be there. */
export async function goToTransfert(page: Page, { handed }: Transfert) {
  const before = handed.length;
  await page
    .getByRole("button", { name: "A Transfert link", exact: true })
    .last()
    .click();
  await expect(page.getByRole("heading", { name: "Transfert" })).toBeVisible({
    timeout: 60_000,
  });
  expect(handed.length).toBe(before + 1);
  const last = handed.at(-1)!;
  expect(page.url()).toBe(`${site}/?handover=${last.id}`);
  return last;
}
