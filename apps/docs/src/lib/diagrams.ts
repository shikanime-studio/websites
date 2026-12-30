/** The value of a token, in the mode that is on. */
function colorOf(token: string): string {
  const probe = document.createElement("span");
  probe.style.color = `var(--studio-${token})`;
  document.body.append(probe);
  const { color } = getComputedStyle(probe);
  probe.remove();
  return color;
}

/** The colors of the page, by the names that Mermaid has for them. */
function themeVariables() {
  const canvas = colorOf("canvas");
  const surface = colorOf("surface");
  const ink = colorOf("ink");
  const muted = colorOf("muted");
  const hairline = colorOf("hairline");
  return {
    background: canvas,
    primaryColor: surface,
    primaryTextColor: ink,
    primaryBorderColor: muted,
    secondaryColor: surface,
    tertiaryColor: canvas,
    tertiaryBorderColor: hairline,
    lineColor: muted,
    textColor: ink,
    clusterBkg: canvas,
    clusterBorder: hairline,
    edgeLabelBackground: canvas,
    noteBkgColor: surface,
    noteTextColor: ink,
    noteBorderColor: hairline,
    fontFamily: getComputedStyle(document.body).fontFamily,
  };
}

let count = 0;

async function drawNow(text: string, frame: HTMLElement): Promise<void> {
  const { default: mermaid } = await import("mermaid");
  mermaid.initialize({
    startOnLoad: false,
    theme: "base",
    themeVariables: themeVariables(),
  });
  count += 1;
  const { svg } = await mermaid.render(`diagram-${String(count)}`, text);
  frame.innerHTML = svg;
  // On a phone a wide one scrolls, as its words would be too small to read.
  const drawn = frame.querySelector("svg");
  if (drawn) drawn.style.minWidth = `min(${drawn.style.maxWidth}, 40rem)`;
}

let drawing: Promise<unknown> = Promise.resolve();

/**
 * Draws a diagram in the colors of the page. One after the other, as Mermaid
 * has a single set of colors.
 */
export function drawDiagram(text: string, frame: HTMLElement): Promise<void> {
  const drawn = drawing.then(() => drawNow(text, frame));
  drawing = drawn.catch(() => {});
  return drawn;
}
