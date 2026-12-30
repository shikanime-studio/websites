import type { Cell, Turn } from "../lib/duel";
import {
  board,
  canCast,
  cast,
  cells,
  end,
  middle,
  remilia,
  same,
  seal,
  start,
  stepsFrom,
  walk,
} from "../lib/duel";
import { clear, volley } from "./volley";

const arrows: Record<string, Cell> = {
  // Along the sides of the board, which is turned by an eighth: to the upper
  // right, the lower left, the upper left and the lower right.
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

function play(section: HTMLElement) {
  const need = (what: string): HTMLElement => {
    const found = section.querySelector<HTMLElement>(what);
    if (!found) throw new Error(`The duel has no ${what}.`);
    return found;
  };
  const picture = section.querySelector<SVGSVGElement>("[data-board]");
  const canvas = section.querySelector("canvas");
  const reimu = section.querySelector<SVGGElement>("[data-person=reimu]");
  const foe = section.querySelector<SVGGElement>("[data-person=remilia]");
  if (!picture || !canvas || !reimu || !foe) return;
  const hand = need("form");
  const said = need("[role=status]");
  const [casts, ends, again] = ["cast", "end", "again"].map((what) =>
    need(`[data-${what}]`),
  );
  if (!(casts instanceof HTMLButtonElement) || !ends || !again) return;
  const { how = "", cracked = "", far = "" } = hand.dataset;
  const ground = Array.from(
    section.querySelectorAll<SVGGElement>("[data-cell]"),
  );
  let turn = start;

  const answered = () =>
    section.querySelector<HTMLElement>(`[data-answer=${turn.answer}]`);

  const words = () => {
    if (turn.answer) return answered()?.getAttribute("data-said") ?? "";
    if (turn.dealt > 0) return cracked;
    return turn.points >= seal.cost && !canCast(turn) ? far : how;
  };

  const show = () => {
    const { left, top } = middle(turn.hero);
    reimu.style.transform = `translate(${left}px, ${top}px)`;
    // Whoever stands further down the board stands in front.
    const isBehind = turn.hero.x + turn.hero.y < remilia.x + remilia.y;
    if (isBehind !== (reimu.nextElementSibling === foe)) {
      picture.insertBefore(reimu, isBehind ? foe : foe.nextSibling);
    }
    const steps = stepsFrom(turn.hero);
    for (const [index, cell] of ground.entries()) {
      const away = steps.get(index) ?? Infinity;
      const isNear = !turn.answer && away > 0 && away <= turn.steps;
      cell.toggleAttribute("data-near", isNear);
    }
    const isOver = turn.answer !== undefined;
    picture.toggleAttribute("data-over", isOver);
    need("[data-points]").textContent = String(turn.points);
    need("[data-steps]").textContent = String(turn.steps);
    casts.disabled = !canCast(turn);
    casts.hidden = isOver;
    ends.hidden = isOver;
    again.hidden = !isOver;
    said.textContent = words();
    answered()?.setAttribute("data-found", "");
  };

  /** Where the middle of a person is on the canvas. */
  const spot = (cell: Cell) => {
    const { width, height } = canvas.getBoundingClientRect();
    const scale = Math.max(width / board.width, height / board.height);
    const { left, top } = middle(cell);
    return {
      left: width / 2 + (left - board.width / 2) * scale,
      top: height / 2 + (top - 80 - board.height / 2) * scale,
    };
  };

  const strike = (person: SVGGElement) => {
    person.removeAttribute("data-struck");
    requestAnimationFrame(() => person.setAttribute("data-struck", ""));
  };

  const go = (next: Turn) => {
    if (next === turn) return;
    turn = next;
    show();
  };

  hand.hidden = false;
  show();

  casts.addEventListener("click", () => {
    go(cast(turn));
    volley(canvas, "reimu", spot(turn.hero), canvas.clientWidth * 0.3);
    strike(foe);
    if (turn.answer) again.focus({ preventScroll: true });
  });

  const finish = () => {
    if (turn.answer) return;
    go(end(turn));
    volley(canvas, "remilia", spot(start.hero), canvas.clientWidth * 0.42);
    if (turn.answer === "hit") strike(reimu);
  };

  hand.addEventListener("submit", (event) => {
    event.preventDefault();
    finish();
    again.focus({ preventScroll: true });
  });

  again.addEventListener("click", () => {
    clear(canvas);
    go(start);
    picture.focus({ preventScroll: true });
  });

  picture.addEventListener("click", ({ target }) => {
    if (!(target instanceof Element)) return;
    const index = target.closest("[data-cell]")?.getAttribute("data-cell");
    const cell = index ? cells[Number(index)] : undefined;
    if (cell && !same(cell, turn.hero)) go(walk(turn, cell));
  });

  picture.addEventListener("keydown", (event) => {
    const by = arrows[event.key];
    if (by) {
      event.preventDefault();
      const { x, y } = turn.hero;
      go(walk(turn, { x: x + by.x, y: y + by.y }));
    }
    if (event.key === "Enter") finish();
  });
}

const section = document.querySelector<HTMLElement>("#duel");
if (section) play(section);
