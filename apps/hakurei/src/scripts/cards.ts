import { casters } from "../lib/danmaku";
import { volley } from "./volley";

const section = document.querySelector<HTMLElement>("#cards");
const canvas = section?.querySelector("canvas");
const state = section?.querySelector<HTMLElement>("[role=status]");

if (section && canvas && state) {
  const { some = "", all = "", blank = "", call: again = "" } = section.dataset;
  const cards = Array.from(
    section.querySelectorAll<HTMLElement>("[data-caster]"),
  );
  state.hidden = false;

  for (const card of cards) {
    const key = card.querySelector("button");
    const does = key?.querySelector(".does");
    const name = card.querySelector<HTMLElement>(".called");
    const caster = casters.find(
      (one) => one === card.getAttribute("data-caster"),
    );
    if (!key || !does || !name || !caster) continue;
    // The page comes with the names, for whoever cannot run this.
    const called = name.textContent;
    card.setAttribute("data-name", "blank");
    name.ariaLabel = blank;
    name.role = "img";
    key.hidden = false;

    const call = () => {
      const area = canvas.getBoundingClientRect();
      const box = card.getBoundingClientRect();
      const from = {
        left: box.left + box.width / 2 - area.left,
        top: box.top + box.height * 0.45 - area.top,
      };
      volley(canvas, caster, from, Math.max(480, area.width * 0.75));
    };

    key.addEventListener("click", () => {
      if (card.getAttribute("data-name") === "written") {
        call();
        return;
      }
      card.setAttribute("data-name", "written");
      name.ariaLabel = called;
      does.textContent = again;
      const isDone = cards.every(
        (one) => one.getAttribute("data-name") === "written",
      );
      state.textContent = isDone ? all : some;
      // Once the brush is through.
      setTimeout(call, 650);
    });
  }
}
