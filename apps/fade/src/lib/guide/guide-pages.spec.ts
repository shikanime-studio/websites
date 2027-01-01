import type { Language } from "@shikanime-studio/design/i18n";
import type { RenderPlugin } from "@shikanime-studio/images";
import { languages } from "@shikanime-studio/design/i18n";
import { paramsOf } from "@shikanime-studio/images";
import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { useWords } from "../../i18n/messages";
import { useModuleWords } from "../../i18n/module-words";
import { hookIn } from "../../i18n/testing";
import { ownAnswering } from "../ask/own-answering";
import { ownAssistantTools } from "../assistant/assistant";
import { ownExporters } from "../export/exporters";
import { plugins } from "../plugins/plugins";
import { ScopeIds } from "../scopes/scopes";
import { keymaps } from "../shortcuts/keymaps";
import { JoinedTools } from "../workspace/joined-tools";
import { guideOf, GuidePages, SharedGuides } from "./guide-pages";

/** The pages of the guide, by their files. */
const pages: Readonly<Record<string, unknown>> = import.meta.glob(
  "../../../guide/*.md",
  { eager: true, import: "default", query: "?raw" },
);

/** What is beside the code of the modules. */
const beside: Readonly<Record<string, unknown>> = import.meta.glob(
  [
    "../../../../../packages/effects/own/*.guide*.md",
    "../../../../../packages/images/src/engine/plugins/*.guide*.md",
    "../**/*.guide*.md",
  ],
  { eager: true, import: "default", query: "?raw" },
);

const codes = languages.map(({ code }) => code);

const ModuleOf = /^module: (.+)$/m;
const LanguageOf = /\.guide\.([a-z]{2})\.md$/;

/** A name may go on in the next line. */
const inOneLine = (text: string) => text.replace(/\s*\n\s*/g, " ");

const keyOf = (guide: string, language: string) => `${guide} ${language}`;

const guides = new Map(
  Object.entries(beside).map(([file, text]) => [
    keyOf(
      ModuleOf.exec(String(text))?.[1] ?? file,
      LanguageOf.exec(file)?.[1] ?? "en",
    ),
    inOneLine(String(text)),
  ]),
);

/** What the guide of a module says, or nothing where there is none. */
const toldOf = (guide: string, language: string) =>
  guides.get(keyOf(guide, language)) ?? "";

const idOf = (title: string) => title.toLowerCase().replaceAll(" ", "-");

/** The ids of the headings of a page. */
const headingsOf = (text: string) =>
  Array.from(text.matchAll(/^## (.+)$/gm), ([, title = ""]) => idOf(title));

/** The setting of a module by a name that the guide may tell of it with. */
function namesOf(plugin: RenderPlugin, language: Language, param: string) {
  const words = hookIn(language, useModuleWords);
  const controls = (plugin.controls ?? []).filter((control) =>
    paramsOf(control).includes(param),
  );
  const groups = [plugin.params[param]?.group, ...controls.map((c) => c.group)];
  return [
    words.param(plugin, param),
    ...controls.map((control) => words.control(control)),
    ...groups.flatMap((group) =>
      group === undefined ? [] : words.group(group),
    ),
  ];
}

describe("the guides of the modules", () => {
  const known = [...plugins.map(({ id }) => id), ...SharedGuides];

  it.each(known)("there is one for %s in every language", (guide) => {
    for (const code of codes) expect(toldOf(guide, code)).not.toBe("");
  });

  it("are all of a module that there is", () => {
    const all = known.flatMap((guide) =>
      codes.map((code) => keyOf(guide, code)),
    );
    expect([...guides.keys()].sort()).toEqual(all.sort());
  });

  it.each(plugins)("that of $id tells of each of its settings", (plugin) => {
    for (const code of codes) {
      const text = toldOf(plugin.id, code);
      const untold = Object.keys(plugin.params).filter(
        (param) =>
          !namesOf(plugin, code, param).some((name) =>
            text.includes(`**${name}**`),
          ),
      );
      expect({ code, untold }).toEqual({ code, untold: [] });
    }
  });

  const isOptional = ({ isAlwaysOn }: { readonly isAlwaysOn: boolean }) =>
    !isAlwaysOn;

  it("name each module that shares one", () => {
    for (const code of codes) {
      const t = hookIn(code, useWords);
      const shared = {
        previews: [
          ...[t("viewer.video"), t("viewer.audio")],
          ...[t("viewer.pdf"), t("viewer.text")],
        ],
        "export-formats": ownExporters
          .filter(isOptional)
          .map(({ name }) => name),
        "connected-assistants": ownAssistantTools
          .filter(isOptional)
          .map(({ label }) => t(label)),
        "answers-in-ask": ownAnswering.map(({ title, name }) =>
          title ? t(title) : name,
        ),
        "keys-of-other-apps": keymaps.map(({ name }) => name),
      };
      for (const [guide, names] of Object.entries(shared)) {
        const text = toldOf(guide, code);
        const untold = names.filter((name) => !text.includes(`**${name}**`));
        expect({ code, guide, untold }).toEqual({ code, guide, untold: [] });
      }
    }
  });
});

describe("the pages about the rest of Fade", () => {
  it.each(ScopeIds)("there is one for %s", (id) => {
    expect(GuidePages[id]).toBeTruthy();
  });

  const spots = Object.entries(GuidePages).flatMap(([id, spot]) =>
    spot ? [{ id, spot }] : [],
  );

  it.each(spots)("the page and the heading of $id are there", ({ spot }) => {
    const text = String(pages[`../../../guide/${spot.path}.md`] ?? "");
    expect(text).not.toBe("");
    if (spot.part !== undefined) {
      expect(headingsOf(text)).toContain(spot.part);
    }
  });
});

/** The id of an effect, of a panel, or of what only a device knows. */
const added = fc.stringMatching(/^[a-zA-Z\d][\w.:/-]{0,40}$/);
const workspace = fc.option(fc.stringMatching(/^[a-z]{1,9}$/), {
  nil: undefined,
});

const addressOf = (id: string, workspace?: string) =>
  new URL(guideOf(id, workspace) ?? "", "https://fade.test");

describe("guideOf", () => {
  it("leads to the guide on the page of any module, and back to the same place", async () => {
    const module = fc.oneof(
      added.filter(
        (id) =>
          !Object.hasOwn(GuidePages, id) &&
          !JoinedTools.some((tool) => tool.id === id),
      ),
      fc.constantFrom(...plugins.map(({ id }) => id)),
    );
    await fc.assert(
      fc.property(module, workspace, (id, workspace) => {
        const { pathname, hash, searchParams } = addressOf(id, workspace);
        expect(pathname).toBe(`/modules/${encodeURIComponent(id)}`);
        expect(hash).toBe("#guide");
        expect(searchParams.get("workspace") ?? undefined).toBe(workspace);
      }),
    );
  });

  it.each(JoinedTools)("leads from $id to its first module", (tool) => {
    expect(addressOf(tool.id)).toEqual(addressOf(tool.parts[0] ?? ""));
  });

  it("has nothing for what says all itself", () => {
    expect(guideOf("camera")).toBeUndefined();
  });
});
