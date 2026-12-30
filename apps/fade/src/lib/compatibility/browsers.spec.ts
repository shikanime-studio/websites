import type {
  CompatStatement,
  Identifier,
  SimpleSupportStatement,
} from "@mdn/browser-compat-data";
import type { Browser, Support } from "./browsers";
import type { Feature } from "./features";
import bcd from "@mdn/browser-compat-data" with { type: "json" };
import { expect, it } from "vitest";
import { Browsers, support } from "./browsers";
import { Features } from "./features";

/** What Fade calls for each feature. All of it has to be there. */
const Calls: Readonly<Record<Feature, readonly string[]>> = {
  edits: ["GPU.requestAdapter", "OffscreenCanvas.getContext.webgpu_context"],
  folders: ["Window.showDirectoryPicker"],
  copies: [
    "StorageManager.getDirectory",
    "FileSystemFileHandle.createWritable",
  ],
  projects: ["IDBFactory.open", "IDBObjectStore.getAll"],
  saving: ["Window.showSaveFilePicker"],
  webp: [
    "OffscreenCanvas.convertToBlob",
    "HTMLCanvasElement.toBlob.type_parameter_webp",
  ],
  asking: ["LanguageModel"],
};

type Known = keyof CompatStatement["support"];

/** Edge is told with Chrome, as they are one engine. */
const Columns: Readonly<Record<Browser, readonly Known[]>> = {
  chrome: ["chrome", "edge"],
  chromeAndroid: ["chrome_android"],
  firefox: ["firefox"],
  firefoxAndroid: ["firefox_android"],
  safari: ["safari"],
  safariIos: ["safari_ios"],
};

function statementsOf(call: string, browser: Known) {
  let at: Identifier | undefined = bcd.api;
  for (const part of call.split(".")) at = at?.[part];
  const found = at?.__compat?.support[browser];
  if (!found) throw new Error(`MDN has nothing on ${call} in ${browser}`);
  return [found].flat();
}

/** Behind a flag, or under another name, is no use to Fade. */
const isUsable = (statement: SimpleSupportStatement) =>
  !statement.flags &&
  !statement.prefix &&
  !statement.alternative_name &&
  typeof statement.version_added === "string" &&
  statement.version_added !== "preview";

function supportOf(call: string, browser: Known): Support {
  const usable = statementsOf(call, browser).filter(isUsable);
  const current = usable.find(({ version_removed: removed }) => !removed);
  if (!current) return { works: "no" };
  const versions = usable.map(({ version_added: added }) =>
    Number.parseFloat(String(added).replace("≤", "")),
  );
  return {
    works: current.partial_implementation ? "some" : "yes",
    since: Math.min(...versions),
  };
}

/** Chrome and Edge share a column: what only one of them can, works in part. */
function togetherOf(all: readonly Support[]): Support {
  const able = all.filter((one) => one.works !== "no");
  if (able.length === 0) return { works: "no" };
  const { works, since } = worstOf(able) as Exclude<Support, { works: "no" }>;
  return { works: able.length < all.length ? "some" : works, since };
}

/** As good as the worst of them. */
function worstOf(all: readonly Support[]): Support {
  let since = 0;
  let works: "yes" | "some" = "yes";
  for (const one of all) {
    if (one.works === "no") return one;
    if (one.works === "some") works = "some";
    since = Math.max(since, one.since);
  }
  return { works, since };
}

it("says of other browsers what MDN says", () => {
  const known = Object.fromEntries(
    Features.map((feature) => [
      feature,
      Object.fromEntries(
        Browsers.map((browser) => [
          browser,
          worstOf(
            Calls[feature].map((call) =>
              togetherOf(Columns[browser].map((one) => supportOf(call, one))),
            ),
          ),
        ]),
      ),
    ]),
  );
  expect(support).toEqual(known);
});
