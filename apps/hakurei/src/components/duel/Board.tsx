import type { RefObject } from "react";
import type { Cell, Turn } from "../../lib/duel";
import reimu from "../../assets/people/reimu.webp?h=412&as=meta:src;width;height";
import foe from "../../assets/people/remilia.webp?h=356&as=meta:src;width;height";
import hall from "../../assets/scenes/duel.webp?w=1080;1920&format=avif;webp&as=picture";
import { useWords } from "../../i18n/messages";
import { remilia, same, board as size, walk } from "../../lib/duel";
import { Scene } from "../pictures/Scene";
import { Ground } from "./Ground";
import { Person } from "./Person";

/**
 * Along the sides of the board, which is turned by an eighth: to the upper
 * right, the lower left, the upper left and the lower right.
 */
const arrows: Record<string, Cell> = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

/** Drawn at half of its pixels, so that it is sharp on a phone. */
const drawn = (picture: { src: string; width: number; height: number }) => ({
  href: picture.src,
  width: picture.width / 2,
  height: picture.height / 2,
});
const pictures = { reimu: drawn(reimu), remilia: drawn(foe) };

export function Board({
  turn,
  strikes,
  isReady,
  board,
  canvas,
  onTurn,
  onEnd,
}: {
  turn: Turn;
  strikes: { readonly reimu: number; readonly remilia: number };
  isReady: boolean;
  board: RefObject<SVGSVGElement | null>;
  /** Where the bullets fly. */
  canvas: RefObject<HTMLCanvasElement | null>;
  onTurn: (next: Turn) => void;
  onEnd: () => void;
}) {
  const words = useWords();
  const { hero } = turn;
  const people = [
    { who: "remilia", cell: remilia } as const,
    { who: "reimu", cell: hero } as const,
  ];
  // Whoever stands further down the board stands in front.
  if (hero.x + hero.y < remilia.x + remilia.y) people.reverse();
  const walkTo = (to: Cell) => {
    if (!same(to, hero)) onTurn(walk(turn, to));
  };
  return (
    <div className="board">
      <Scene
        className="hall"
        picture={hall}
        sizes="(max-width: 64rem) 178vw, 100vw"
      />
      <svg
        aria-label={words["duel.board"]}
        data-board
        data-over={turn.answer !== undefined || undefined}
        onKeyDown={(event) => {
          const by = arrows[event.key];
          if (by) {
            event.preventDefault();
            walkTo({ x: hero.x + by.x, y: hero.y + by.y });
          }
          if (event.key === "Enter") onEnd();
        }}
        preserveAspectRatio="xMidYMid slice"
        ref={board}
        role="application"
        tabIndex={0}
        viewBox={`0 0 ${String(size.width)} ${String(size.height)}`}
      >
        <defs>
          <pattern
            height="16"
            id="hatch"
            patternTransform="rotate(-27)"
            patternUnits="userSpaceOnUse"
            width="16"
          >
            <path d="M0 4H16" stroke="#ff9ad5" strokeWidth="3" />
          </pattern>
        </defs>
        <Ground onWalk={walkTo} turn={isReady ? turn : undefined} />
        {people.map(({ who, cell }) => (
          <Person
            cell={cell}
            key={who}
            picture={pictures[who]}
            strikes={strikes[who]}
            who={who}
          />
        ))}
      </svg>
      <canvas aria-hidden="true" ref={canvas} />
    </div>
  );
}
