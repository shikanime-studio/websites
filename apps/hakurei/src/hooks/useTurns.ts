import type { RefObject } from "react";
import { useEffect, useRef, useState } from "react";

/** In pixels, how far off still counts as there. */
const near = 8;
/** In milliseconds, without moving, until it has come to rest. */
const rest = 200;

/** Turns what scrolls to the side, from one `li` in it to the next. */
export function useTurns(scroll: RefObject<HTMLElement | null>) {
  const [ends, setEnds] = useState({ isFirst: true, isLast: false });
  // Where it is going, as somebody may press again before it is there.
  const aimRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    const roll = scroll.current;
    if (!roll) return undefined;
    let resting: ReturnType<typeof setTimeout> | undefined;
    const show = () => {
      const left = roll.scrollWidth - roll.clientWidth - roll.scrollLeft;
      const [isFirst, isLast] = [roll.scrollLeft < near, left < near];
      setEnds((before) =>
        before.isFirst === isFirst && before.isLast === isLast
          ? before
          : { isFirst, isLast },
      );
    };
    const move = () => {
      clearTimeout(resting);
      resting = setTimeout(() => {
        aimRef.current = undefined;
      }, rest);
      show();
    };
    show();
    roll.addEventListener("scroll", move, { passive: true });
    return () => {
      clearTimeout(resting);
      roll.removeEventListener("scroll", move);
    };
  }, [scroll]);

  const turn = (towards: "back" | "onward") => {
    const roll = scroll.current;
    if (!roll) return;
    const slips = Array.from(roll.querySelectorAll("li"));
    const begin = slips[0]?.offsetLeft ?? 0;
    const lefts = slips.map((slip) => slip.offsetLeft - begin);
    const from = aimRef.current ?? roll.scrollLeft;
    aimRef.current =
      towards === "back"
        ? lefts.findLast((left) => left < from - near)
        : lefts.find((left) => left > from + near);
    const edge = towards === "back" ? 0 : roll.scrollWidth;
    roll.scrollTo({ left: aimRef.current ?? edge });
  };

  return { ...ends, turn };
}
