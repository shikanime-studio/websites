import type { RefObject } from "react";
import type { Word } from "../../i18n/messages";
import type { Turn } from "../../lib/duel";
import { useWords } from "../../i18n/messages";
import { canCast, seal } from "../../lib/duel";

function saidOf(turn: Turn): Word {
  if (turn.answer) return `answer.${turn.answer}.said`;
  if (turn.dealt > 0) return "duel.cracked";
  const isFar = turn.points >= seal.cost && !canCast(turn);
  return isFar ? "duel.far" : "duel.how";
}

interface HandProps {
  turn: Turn;
  isReady: boolean;
  /** The key that is there once the turn is over. */
  again: RefObject<HTMLButtonElement | null>;
  onCast: () => void;
  onEnd: () => void;
  onAgain: () => void;
}

/** What can be done in this turn, and what came of it. */
export function Hand(props: HandProps) {
  const { turn, isReady, again, onCast, onEnd, onAgain } = props;
  const words = useWords();
  const isOver = turn.answer !== undefined;
  return (
    <form
      className="hand"
      hidden={!isReady}
      onSubmit={(event) => {
        event.preventDefault();
        onEnd();
      }}
    >
      <p className="said" role="status">
        {words[saidOf(turn)]}
      </p>
      <Left turn={turn} />
      <button
        className="key key--paper"
        disabled={!canCast(turn)}
        hidden={isOver}
        onClick={onCast}
        type="button"
      >
        {words["duel.cast"]}
        <small>{words["duel.cost"]}</small>
      </button>
      <button className="key" hidden={isOver} type="submit">
        {words["duel.end"]}
      </button>
      <button
        className="key"
        hidden={!isOver}
        onClick={onAgain}
        ref={again}
        type="button"
      >
        {words["duel.again"]}
      </button>
    </form>
  );
}

/** What is left to spend in this turn. */
function Left({ turn }: { turn: Turn }) {
  const words = useWords();
  return (
    <p className="left">
      <span>
        <b>{turn.points}</b> {words["duel.ap"]}
      </span>
      <span>
        <b>{turn.steps}</b> {words["duel.mp"]}
      </span>
    </p>
  );
}
