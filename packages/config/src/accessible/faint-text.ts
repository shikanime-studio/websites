import type { Page } from "@playwright/test";

/**
 * Text that is too faint (WCAG 1.4.3), also over the lines of the grid, where
 * axe gives up. It runs in the page, so it uses nothing from outside.
 */
function faintText(letter: RegExp): string[] {
  type Color = readonly [red: number, green: number, blue: number, a: number];
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return ["no canvas to read colors with"];
  const known = new Map<string, Color>();
  /** Of any way to write one, as the browser draws it. */
  const drawn = (css: string): Color => {
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = css;
    context.fillRect(0, 0, 1, 1);
    const { data } = context.getImageData(0, 0, 1, 1);
    const [red = 0, green = 0, blue = 0, a = 0] = data;
    return [red, green, blue, a / 255];
  };
  const colorOf = (css: string): Color => {
    const color = known.get(css) ?? drawn(css);
    known.set(css, color);
    return color;
  };
  const over = (top: Color, under: Color): Color => {
    const mix = (index: 0 | 1 | 2) =>
      top[index] * top[3] + under[index] * (1 - top[3]);
    return [mix(0), mix(1), mix(2), 1];
  };
  const linear = (part: number) =>
    part <= 10.31 ? part / 3294.6 : ((part / 255 + 0.055) / 1.055) ** 2.4;
  const lightOf = ([red, green, blue]: Color) =>
    0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
  const contrast = (one: Color, other: Color) => {
    const lights = [lightOf(one), lightOf(other)];
    return (Math.max(...lights) + 0.05) / (Math.min(...lights) + 0.05);
  };
  const withAncestors = (element: Element | null): Element[] =>
    element ? [element, ...withAncestors(element.parentElement)] : [];
  /** What the text stands on, or nothing where that is a picture. */
  const groundOf = (around: readonly Element[]): Color | undefined => {
    const styles = around.map((element) => getComputedStyle(element));
    const colors = styles.map(({ backgroundColor }) =>
      colorOf(backgroundColor),
    );
    const last = colors.findIndex(([, , , a]) => a === 1);
    const end = last < 0 ? colors.length : last + 1;
    const isPicture = styles
      .slice(0, end)
      .some(({ backgroundImage }) => backgroundImage.includes("url("));
    if (isPicture) return undefined;
    return colors
      .slice(0, end)
      .reduceRight<Color>(
        (under, layer) => over(layer, under),
        colorOf("Canvas"),
      );
  };
  /** What large text needs, and any other. */
  const neededFor = ({ fontSize, fontWeight }: CSSStyleDeclaration) => {
    const size = Number.parseFloat(fontSize);
    const isLarge = size >= 24 || (size >= 18.66 && Number(fontWeight) >= 700);
    return isLarge ? 3 : 4.5;
  };
  const notRead =
    "[disabled], [aria-disabled=true], [inert], [aria-hidden=true], option, script, style, noscript, svg, canvas";
  const isRead = (element: Element) => {
    const { width, height } = element.getBoundingClientRect();
    return (
      !element.closest(notRead) &&
      // The name of something that is off.
      !element
        .closest("label")
        ?.control?.matches(":disabled, [aria-disabled=true]") &&
      element.checkVisibility({ visibilityProperty: true }) &&
      // What only a screen reader gets is one pixel wide.
      width > 1 &&
      height > 1
    );
  };
  const faultOf = (words: string, element: Element) => {
    const around = withAncestors(element);
    const ground = groundOf(around);
    const opacity = around.reduce(
      (left, each) => left * Number(getComputedStyle(each).opacity),
      1,
    );
    // It is on its way in or out.
    if (!ground || opacity === 0) return [];
    const style = getComputedStyle(element);
    const [red, green, blue, a] = colorOf(style.color);
    // Its letters are cut out of a picture, which only an eye can judge.
    if (a === 0 && style.backgroundClip === "text") return [];
    const found = contrast(
      over([red, green, blue, a * opacity], ground),
      ground,
    );
    // A color is rounded to whole steps.
    return found < neededFor(style) - 0.01
      ? [`too faint: "${words.slice(0, 40)}", ${found.toFixed(2)}`]
      : [];
  };

  const faults = new Set<string>();
  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    const { currentNode: text } = texts;
    const words = text.textContent?.trim() ?? "";
    const element = text.parentElement;
    // A dot or a line by itself says nothing.
    if (!element || !letter.test(words) || !isRead(element)) continue;
    for (const fault of faultOf(words, element)) faults.add(fault);
  }
  return [...faults];
}

const letterOrDigit = /[\p{L}\p{N}]/u;

/** The text that is too faint to be read by everyone, each with its contrast. */
export const faultsOfText = (page: Page) =>
  page.evaluate(faintText, letterOrDigit);
