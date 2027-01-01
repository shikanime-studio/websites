import type { Language } from "@shikanime-studio/design/i18n";
import type { Spot } from "@shikanime-studio/guide";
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
import { guideOf, GuidePages, PartHeadings, partPage } from "./guide-pages";

const files: Readonly<Record<string, unknown>> = import.meta.glob(
  "../../../guide/**/*.md",
  { eager: true, import: "default", query: "?raw" },
);

const codes = languages.map(({ code }) => code);

/** The text of a page as it is written, or nothing where there is none. */
function textOf({ path }: Spot.Spot, language: string): string {
  const ending = language === "en" ? "md" : `${language}.md`;
  return String(files[`../../../guide/${path}.${ending}`] ?? "");
}

const Title = /^## (.+)$/;
const idOf = (title: string) => title.toLowerCase().replaceAll(" ", "-");

/** Each part of a page with the id of its heading, and what is before them. */
const partsOf = (text: string) =>
  text.split(/^(?=## )/m).map((part) => {
    const [line = ""] = part.split("\n");
    return { title: Title.exec(line)?.[1], part };
  });

/** A name may go on in the next line. */
const inOneLine = (text: string) => text.replace(/\s*\n\s*/g, " ");

/** What a page says at a spot. Translations have their parts in one order. */
function toldAt(spot: Spot.Spot, language: string): string {
  const at = partsOf(textOf(spot, "en")).findIndex(({ title }) =>
    spot.part === undefined
      ? title === undefined
      : title !== undefined && idOf(title) === spot.part,
  );
  return inOneLine(partsOf(textOf(spot, language))[at]?.part ?? "");
}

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

describe("the pages of the guide", () => {
  const known = [
    ...plugins.map(({ id }) => id),
    ...JoinedTools.map(({ id }) => id),
    ...ScopeIds,
  ];

  it.each(known)("there is one for %s", (id) => {
    expect(GuidePages[id]).toBeTruthy();
  });

  const spots = [
    ...Object.entries(GuidePages),
    ...PartHeadings.map((part) => [part, partPage(part)] as const),
  ].flatMap(([id, spot]) => (spot ? [{ id, spot }] : []));

  it.each(spots)("the page and the heading of $id are there", ({ spot }) => {
    // The other pages are in English only for now.
    const written = spot.path.startsWith("tools/") ? codes : ["en"];
    for (const code of written) {
      expect(toldAt(spot, code).trim()).not.toBe("");
    }
  });

  it.each(plugins)("that of $id tells of each of its settings", (plugin) => {
    const spot = GuidePages[plugin.id];
    for (const code of codes) {
      const text = spot ? toldAt(spot, code) : "";
      const untold = Object.keys(plugin.params).filter(
        (param) =>
          !namesOf(plugin, code, param).some((name) =>
            text.includes(`**${name}**`),
          ),
      );
      expect({ code, untold }).toEqual({ code, untold: [] });
    }
  });

  it("those of other modules name each of them", () => {
    for (const code of codes) {
      const t = hookIn(code, useWords);
      const text = inOneLine(textOf(partPage("people"), code));
      const untold = [
        ...[t("module.people"), t("watermark")],
        ...[t("viewer.video"), t("viewer.audio")],
        ...[t("viewer.pdf"), t("viewer.text")],
        ...ownExporters
          .filter((one) => !one.isAlwaysOn)
          .map(({ name }) => name),
        ...ownAssistantTools
          .filter((one) => !one.isAlwaysOn)
          .map(({ label }) => t(label)),
        ...ownAnswering.map(({ title, name }) => (title ? t(title) : name)),
        ...keymaps.map(({ name }) => name),
      ].filter(
        (name) => !text.includes(`**${name}**`) && !text.includes(`## ${name}`),
      );
      expect({ code, untold }).toEqual({ code, untold: [] });
    }
  });
});

/** The id of an effect, of a panel, or of what only a device knows. */
const added = fc.stringMatching(/^[a-zA-Z\d][\w.-]{0,40}$/);

describe("guideOf", () => {
  it("leads to a page of its own for whatever people added", async () => {
    await fc.assert(
      fc.property(added, (id) => {
        fc.pre(!Object.hasOwn(GuidePages, id));
        const address = new URL(guideOf(id) ?? "", "https://fade.test");
        const [, name = ""] = address.pathname.split("/guide/modules/");
        expect(decodeURIComponent(name)).toBe(id);
      }),
    );
  });

  it("has nothing for what says all itself", () => {
    expect(guideOf("camera")).toBeUndefined();
  });
});
