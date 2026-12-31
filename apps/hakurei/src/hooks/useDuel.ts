import type { Answer, Turn } from "../lib/duel";
import { useEffect, useRef, useState } from "react";
import { cast, end, start } from "../lib/duel";
import { spotOn } from "../lib/spot";
import { clear, volley } from "../lib/volley";

/** The turn that is played, and the answers that were found until now. */
function useTurn() {
  const [turn, setTurn] = useState(start);
  const [found, setFound] = useState<ReadonlySet<Answer>>(() => new Set());
  const go = (next: Turn) => {
    const { answer } = next;
    setTurn(next);
    if (answer) setFound((before) => new Set(before).add(answer));
  };
  return { found, go, turn };
}

type Who = "reimu" | "remilia";

/** How often each of them was struck, and the bullets on their way. */
function useBullets() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [strikes, setStrikes] = useState({ reimu: 0, remilia: 0 });
  const strike = (who: Who) => {
    setStrikes((before) => ({ ...before, [who]: before[who] + 1 }));
  };
  const fly = (who: Who, from: Turn, reach: number) => {
    if (!canvasRef.current) return;
    const { clientWidth } = canvasRef.current;
    const spot = spotOn(canvasRef.current, from.hero);
    volley(canvasRef.current, who, spot, clientWidth * reach);
  };
  const sweep = () => {
    if (canvasRef.current) clear(canvasRef.current);
  };
  return { canvasRef, fly, strike, strikes, sweep };
}

/** Focuses the key that comes in place of the one that was just pressed. */
function useNextKey(turn: Turn) {
  const againRef = useRef<HTMLButtonElement>(null);
  const isLeavingRef = useRef(false);
  useEffect(() => {
    if (!isLeavingRef.current) return;
    isLeavingRef.current = false;
    againRef.current?.focus({ preventScroll: true });
  }, [turn]);
  const leave = (isLeaving: boolean) => {
    isLeavingRef.current = isLeaving;
  };
  return { againRef, leave };
}

/** One turn to play, by the rules in `lib/duel.ts`. */
export function useDuel() {
  const { found, go, turn } = useTurn();
  const { canvasRef, fly, strike, strikes, sweep } = useBullets();
  const { againRef, leave } = useNextKey(turn);
  const boardRef = useRef<SVGSVGElement>(null);

  const finish = () => {
    if (turn.answer) return;
    const next = end(turn);
    go(next);
    fly("remilia", start, 0.42);
    if (next.answer === "hit") strike("reimu");
  };
  const finishByKey = () => {
    leave(true);
    finish();
  };
  const castSeal = () => {
    const next = cast(turn);
    leave(next.answer !== undefined);
    go(next);
    fly("reimu", turn, 0.3);
    strike("remilia");
  };
  const playAgain = () => {
    sweep();
    go(start);
    boardRef.current?.focus({ preventScroll: true });
  };

  return {
    ...{ againRef, boardRef, canvasRef },
    ...{ castSeal, finish, finishByKey, go, playAgain },
    ...{ found, strikes, turn },
  };
}
