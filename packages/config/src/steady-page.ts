import type { Page, Request } from "@playwright/test";
import { expect, test } from "@playwright/test";

/** What the browser tells of a layout shift. TypeScript has no type for it. */
interface Shift extends PerformanceEntry {
  value: number;
  sources: ReadonlyArray<{
    node: Node | null;
    previousRect: DOMRectReadOnly;
    currentRect: DOMRectReadOnly;
  }>;
}

declare global {
  interface Window {
    /** What moved by itself since the page was opened, each in words. */
    studioShifts?: string[];
  }
}

/** Runs in the page before its own code, so it uses nothing from outside. */
function noteShifts() {
  const shifts: string[] = [];
  window.studioShifts = shifts;
  const place = ({ x, y, width, height }: DOMRectReadOnly) =>
    [x, y, width, height].map((side) => side.toFixed(0)).join(" ");
  const named = (node: Node | null) => {
    const element = node instanceof Element ? node : node?.parentElement;
    if (!element) return "something that is gone";
    const text = element.textContent.trim().slice(0, 30);
    return `${element.tagName.toLowerCase()}.${element.className} "${text}"`;
  };
  // Centered words in another font are narrower or wider around their middle.
  const isRedrawn = (
    node: Node | null,
    from: DOMRectReadOnly,
    to: DOMRectReadOnly,
  ) =>
    (node instanceof Text ||
      (node instanceof Element && node.childElementCount === 0)) &&
    Math.abs(from.y - to.y) < 1 &&
    Math.abs(from.height - to.height) < 1 &&
    Math.abs(from.x + from.width / 2 - (to.x + to.width / 2)) <= 1;
  const isShift = (entry: PerformanceEntry): entry is Shift =>
    "sources" in entry;
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries().filter(isShift)) {
      const moved = entry.sources.flatMap(
        ({ node, previousRect, currentRect }) => {
          const [from, to] = [place(previousRect), place(currentRect)];
          return from === to || isRedrawn(node, previousRect, currentRect)
            ? []
            : [`${named(node)} from ${from} to ${to}`];
        },
      );
      // Letters of another font, in the place of the first.
      if (moved.length === 0) continue;
      shifts.push(`${entry.value.toFixed(4)}: ${moved.join("; ")}`);
    }
  }).observe({ type: "layout-shift", buffered: true });
}

/** How long an answer takes, so that the page is drawn before it is there. */
const late = 400;
/** How long nothing may be on its way until a page counts as done. */
const quiet = 700;
/**
 * Where the development server has StyleX's rules. A page asks for them again as
 * code is compiled, so they count as code, and not as an answer.
 */
const rulesInDevelopment = "/virtual:stylex.css";

/** Stands in for the pictures of other sites, with a size of its own. */
const picture =
  '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500"/>';

/**
 * Lets what a page asks for arrive after the page itself, as from a server far
 * away. The code of the page and its fonts come as fast as they can. Gives back
 * what is still on its way, which is nothing once the page has been quiet for a
 * moment.
 */
async function answerLate(page: Page) {
  const open = new Set<Request>();
  let last = { address: "the page", at: Date.now() };
  const isOver = (request: Request) => {
    open.delete(request);
    last = { address: request.url(), at: Date.now() };
  };
  page.on("requestfinished", isOver);
  page.on("requestfailed", isOver);
  await page.route("**/*", async (route) => {
    const request = route.request();
    const kind = request.resourceType();
    const isCode =
      !["fetch", "xhr", "image"].includes(kind) ||
      new URL(request.url()).pathname === rulesInDevelopment;
    if (isCode) {
      await route.fallback();
      return;
    }
    open.add(request);
    await new Promise((resolve) => setTimeout(resolve, late));
    const isElsewhere = !request.url().startsWith(new URL(page.url()).origin);
    // The page may be left by now.
    await (
      kind === "image" && isElsewhere
        ? route.fulfill({ contentType: "image/svg+xml", body: picture })
        : route.fallback()
    ).catch(() => undefined);
  });
  page.on("framenavigated", () => open.clear());
  return () => {
    if (open.size > 0) return Array.from(open, (request) => request.url());
    return Date.now() - last.at > quiet ? [] : [last.address];
  };
}

/** How long one page may take, which a new dev server still has to compile. */
const patience = 45_000;

/** A phone, and a computer. */
const windows = [
  { width: 390, height: 760 },
  { width: 1280, height: 800 },
] as const;

/**
 * Checks that nothing on these pages moves by itself while they load, however
 * late the answers are. What comes later has its room from the start, or lies
 * over the page.
 */
export async function expectSteady(page: Page, addresses: readonly string[]) {
  const onItsWay = await answerLate(page);
  await page.addInitScript(noteShifts);
  const { timeout } = test.info();
  test.setTimeout(timeout + addresses.length * windows.length * patience);
  for (const address of addresses) {
    for (const size of windows) {
      await test.step(`${address} at ${String(size.width)}px`, async () => {
        await page.setViewportSize(size);
        // A new dev server may load the page again while it compiles.
        await expect(async () => {
          await page.goto(address);
          await expect.poll(onItsWay, { timeout: 15_000 }).toEqual([]);
          expect(await page.evaluate(() => window.studioShifts)).toEqual([]);
        }).toPass({ timeout: patience });
      });
    }
  }
}
