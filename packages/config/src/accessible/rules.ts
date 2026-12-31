import type { Page } from "@playwright/test";
import axe from "axe-core";

declare global {
  interface Window {
    axe: typeof axe;
  }
}

/**
 * What the European rules ask of a page. EN 301 549 takes WCAG over for the web:
 * 2.1 in the version that the law names, 2.2 in the one after. RGAA is how
 * France checks it.
 */
const levels = [
  "wcag2a",
  "wcag2aa",
  "wcag21a",
  "wcag21aa",
  "wcag22aa",
  "EN-301-549",
  "RGAAv4",
];

/** It runs in the page, so it uses nothing from outside. */
async function brokenRules(values: string[]): Promise<string[]> {
  const { violations } = await window.axe.run(document, {
    runOnly: { type: "tag", values },
    resultTypes: ["violations"],
    elementRef: true,
  });
  /** A field takes a press on the box with a line around it, too. */
  const isInLargerField = (element: Element | undefined) => {
    if (!element?.matches("input, textarea")) return false;
    const { parentElement: box } = element;
    return box !== null && box.getBoundingClientRect().height >= 24;
  };
  const isFine = (rule: string, why: string, element: Element | undefined) => {
    // The initials that stand in for a picture are no name.
    if (rule === "label-content-name-mismatch")
      return (element?.textContent.trim().length ?? 0) <= 2;
    // Or it is under a bar that the page scrolls away from.
    return (
      rule === "target-size" &&
      (why.includes("partially obscured") || isInLargerField(element))
    );
  };
  return violations.flatMap(({ id, nodes }) =>
    nodes.flatMap(({ html, any, all, none, element }) => {
      const why = [...any, ...all, ...none]
        .map(({ message }) => message)
        .join("; ");
      return isFine(id, why, element)
        ? []
        : [`${id}: ${html.slice(0, 160)}: ${why}`];
    }),
  );
}

/** What a page breaks by axe's reading of the rules, each in words. */
export async function faultsByRules(page: Page): Promise<string[]> {
  if (!(await page.evaluate(() => "axe" in window)))
    await page.evaluate(axe.source);
  return page.evaluate(brokenRules, levels);
}
