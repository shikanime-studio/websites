/* An example is as high as what is in it, and in the theme of the page. */
const exampleFrames = document.querySelectorAll<HTMLIFrameElement>(
  "iframe[data-example]",
);

function fit(frame: HTMLIFrameElement) {
  const stage = frame.contentDocument?.querySelector("[data-stage]");
  if (!stage || frame.closest("[data-frame=phone]")) return;
  const measure = () => {
    frame.style.height = `${String(Math.ceil(stage.getBoundingClientRect().height))}px`;
  };
  new ResizeObserver(measure).observe(stage);
}

exampleFrames.forEach((frame) => {
  frame.addEventListener("load", () => fit(frame));
  if (frame.contentDocument?.readyState === "complete") fit(frame);
});

new MutationObserver(() => {
  exampleFrames.forEach((frame) => frame.contentWindow?.location.reload());
}).observe(document.documentElement, { attributeFilter: ["data-theme"] });
