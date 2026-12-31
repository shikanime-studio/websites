import { useHydrated } from "@tanstack/react-router";
import { useDuel } from "../../hooks/useDuel";
import { useWords } from "../../i18n/messages";
import { Answers } from "./Answers";
import { Board } from "./Board";
import { Hand } from "./Hand";

/** One turn to play, and what can come of it. */
export function Duel() {
  const words = useWords();
  const isReady = useHydrated();
  const duel = useDuel();
  const { againRef, boardRef, canvasRef, turn } = duel;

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
          onEnd={duel.finish}
          onTurn={duel.go}
          strikes={duel.strikes}
          turn={turn}
        />
        <p aria-hidden="true" className="declared written">
          {words["card.remilia"]}
        </p>
        <Hand
          again={againRef}
          isReady={isReady}
          onAgain={duel.playAgain}
          onCast={duel.castSeal}
          onEnd={duel.finishByKey}
          turn={turn}
        />
      </div>
      <Answers found={duel.found} />
    </section>
  );
}
