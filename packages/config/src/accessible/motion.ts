import type { Page } from "@playwright/test";

/** It runs in the page, so it uses nothing from outside. */
function restless(): string[] {
  // The ring of a picture says the same without a role: `aria-busy` would keep
  // the words of the picture from who listens, until it is scrolled to.
  const waiting =
    "[role=status], [role=progressbar], [aria-busy=true], [data-picture=loading]";
  return document.getAnimations().flatMap(({ effect, playState }) => {
    if (!(effect instanceof KeyframeEffect) || playState !== "running")
      return [];
    const { target } = effect;
    const isEndless = effect.getComputedTiming().iterations === Infinity;
    return isEndless && target?.checkVisibility() && !target.closest(waiting)
      ? [`it never rests: ${target.outerHTML.slice(0, 80)}`]
      : [];
  });
}

/**
 * What goes on moving by itself, with no key to stop it (WCAG 2.2.2). What says
 * that one has to wait may.
 */
export const faultsOfMotion = (page: Page) => page.evaluate(restless);
