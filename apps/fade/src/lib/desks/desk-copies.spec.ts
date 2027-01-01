import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  copyInSight,
  copyOf,
  copyPage,
  DeskAttribute,
  keepCopies,
} from "./desk-copies";

const color = fc.tuple(
  fc.nat({ max: 255 }),
  fc.nat({ max: 255 }),
  fc.nat({ max: 255 }),
);
const words = fc.stringMatching(/^[a-z]{1,9}$/);

/** A page with a drawing, a choice, and a list that is scrolled. */
function makePage(text: string, [red, green, blue]: readonly number[]) {
  const page = document.createElement("main");
  page.innerHTML = `<h1 id="title">${text}</h1><canvas width="4" height="4"></canvas>
    <input type="radio" name="way" checked><iframe></iframe>
    <div class="list" style="height:20px;overflow:auto"><p style="height:400px"></p></div>`;
  document.body.appendChild(page);
  const context = page.querySelector("canvas")?.getContext("2d");
  if (!context) throw new Error("No canvas here");
  context.fillStyle = `rgb(${red}, ${green}, ${blue})`;
  context.fillRect(0, 0, 4, 4);
  return { page, context };
}

describe("how a workspace looked", () => {
  it("stays as it was, whatever the page does after", async () => {
    await fc.assert(
      fc.property(words, color, fc.nat({ max: 300 }), (text, drawn, top) => {
        const { page, context } = makePage(text, drawn);
        page.querySelector(".list")?.scrollTo(0, top);
        const { element, settle } = copyPage(page);
        context.clearRect(0, 0, 4, 4);
        page.querySelector("h1")?.replaceChildren();
        document.body.appendChild(element);
        settle();

        expect(element.querySelector("h1")?.textContent).toBe(text);
        expect(element.querySelector(".list")?.scrollTop).toBe(top);
        const copied = element.querySelector("canvas")?.getContext("2d");
        const [...pixel] = copied?.getImageData(1, 1, 1, 1).data ?? [];
        expect(pixel).toEqual([...drawn, 255]);
        element.remove();
        page.remove();
      }),
    );
  });

  it("takes nothing from the page that it is of", () => {
    const { page } = makePage("a", [0, 0, 0]);
    const { element } = copyPage(page);
    document.body.appendChild(element);
    expect(page.querySelector("input")?.checked).toBe(true);
    expect(element.querySelector("[id], [name], iframe")).toBeNull();
    element.remove();
    page.remove();
  });

  it("is kept for as long as the workspace is there", () => {
    const { page } = makePage("a", [0, 0, 0]);
    page.setAttribute(DeskAttribute, "one");
    copyInSight();
    keepCopies(new Set(["one"]));
    expect(copyOf("one")?.element.textContent).toContain("a");
    keepCopies(new Set());
    expect(copyOf("one")).toBeUndefined();
    page.remove();
  });
});
