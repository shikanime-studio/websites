/*
 * Draws the diagrams in the colors of the page, and again when they change.
 * Without this script a diagram is still there to read, as its text.
 */
const blocks = Array.from(
  document.querySelectorAll<HTMLElement>("pre:has(> .language-mermaid)"),
);

const diagrams = blocks.map((block) => {
  const frame = document.createElement("div");
  frame.className = "diagram";
  return { block, frame, text: block.textContent };
});

/** The value of a token, in the mode that is on. */
function colorOf(token: string): string {
  const probe = document.createElement("span");
  probe.style.color = `var(--studio-${token})`;
  document.body.append(probe);
  const { color } = getComputedStyle(probe);
  probe.remove();
  return color;
}

async function draw() {
  const { default: mermaid } = await import("mermaid");
  const canvas = colorOf("canvas");
  const surface = colorOf("surface");
  const ink = colorOf("ink");
  const muted = colorOf("muted");
  const hairline = colorOf("hairline");
  mermaid.initialize({
    startOnLoad: false,
    theme: "base",
    themeVariables: {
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
    },
  });
  for (const [index, { block, frame, text }] of diagrams.entries()) {
    const { svg } = await mermaid.render(`diagram-${String(index)}`, text);
    frame.innerHTML = svg;
    // On a phone a wide one scrolls, as its words would be too small to read.
    const drawn = frame.querySelector("svg");
    if (drawn) drawn.style.minWidth = `min(${drawn.style.maxWidth}, 40rem)`;
    block.replaceWith(frame);
  }
}

if (diagrams.length > 0) {
  // One after the other, as Mermaid has a single set of colors.
  let drawing = draw();
  const redraw = () => {
    drawing = drawing.then(draw);
  };
  new MutationObserver(redraw).observe(document.documentElement, {
    attributeFilter: ["data-theme"],
  });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", redraw);
}
