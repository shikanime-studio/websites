/* Choosing a product, anywhere on its row, shows its readout. */
const index = document.querySelector<HTMLElement>("[data-index]");

index?.addEventListener("click", ({ target }) => {
  const chosen =
    target instanceof Element
      ? target.closest("tr")?.querySelector<HTMLElement>("[data-product]")
      : undefined;
  if (!chosen) {
    return;
  }
  index.querySelectorAll<HTMLElement>("[data-product]").forEach((button) => {
    button.setAttribute("aria-pressed", String(button === chosen));
  });
  index.querySelectorAll<HTMLElement>("[data-readout]").forEach((readout) => {
    readout.hidden =
      readout.getAttribute("data-readout") !==
      chosen.getAttribute("data-product");
  });
});
