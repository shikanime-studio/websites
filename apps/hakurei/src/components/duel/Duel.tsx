import type { Answer, Turn } from "../../lib/duel";
import { useHydrated } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useWords } from "../../i18n/messages";
import { cast, end, start } from "../../lib/duel";
import { spotOn } from "../../lib/spot";
import { clear, volley } from "../../lib/volley";
import { Answers } from "./Answers";
import { Board } from "./Board";
import { Hand } from "./Hand";

/** One turn to play, by the rules in `lib/duel.ts`. */
export function Duel() {
  const words = useWords();
  const isReady = useHydrated();
  const boardRef = useRef<SVGSVGElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const againRef = useRef<HTMLButtonElement>(null);
  const [turn, setTurn] = useState(start);
  const [found, setFound] = useState<ReadonlySet<Answer>>(() => new Set());
  /** How often each of them was struck. */
  const [strikes, setStrikes] = useState({ reimu: 0, remilia: 0 });

  /** Whether to focus the key that comes in place of the one just pressed. */
  const isLeavingRef = useRef(false);
  useEffect(() => {
    if (!isLeavingRef.current) return;
    isLeavingRef.current = false;
    againRef.current?.focus({ preventScroll: true });
  }, [turn]);

  const go = (next: Turn) => {
    const { answer } = next;
    setTurn(next);
    if (answer) setFound((before) => new Set(before).add(answer));
  };
  const strike = (who: keyof typeof strikes) => {
    setStrikes((before) => ({ ...before, [who]: before[who] + 1 }));
  };
  const fly = (who: keyof typeof strikes, from: Turn, reach: number) => {
    if (!canvasRef.current) return;
    const { clientWidth } = canvasRef.current;
    const spot = spotOn(canvasRef.current, from.hero);
    volley(canvasRef.current, who, spot, clientWidth * reach);
  };
  const finish = () => {
    if (turn.answer) return;
    const next = end(turn);
    go(next);
    fly("remilia", start, 0.42);
    if (next.answer === "hit") strike("reimu");
  };

  return (
    <section aria-labelledby="duel-title" className="duel" id="duel">
      <div className="head">
        <h2 id="duel-title">{words["duel.title"]}</h2>
        <p>{words["duel.text"]}</p>
      </div>
      <div className="stage">
        <Board
          board={boardRef}
          canvas={canvasRef}
          isReady={isReady}
          onEnd={finish}
          onTurn={go}
          strikes={strikes}
          turn={turn}
        />
        <p aria-hidden="true" className="declared written">
          {words["card.remilia"]}
        </p>
        <Hand
          again={againRef}
          isReady={isReady}
          onAgain={() => {
            if (canvasRef.current) clear(canvasRef.current);
            go(start);
            boardRef.current?.focus({ preventScroll: true });
          }}
          onCast={() => {
            const next = cast(turn);
            isLeavingRef.current = next.answer !== undefined;
            go(next);
            fly("reimu", turn, 0.3);
            strike("remilia");
          }}
          onEnd={() => {
            isLeavingRef.current = true;
            finish();
          }}
          turn={turn}
        />
      </div>
      <Answers found={found} />
    </section>
  );
}
