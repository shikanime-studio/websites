import type { Answer } from "../../lib/duel";
import { useWords } from "../../i18n/messages";
import { answers } from "../../lib/duel";

/** The four ways to answer, with a ring around those that somebody found. */
export function Answers({ found }: { found: ReadonlySet<Answer> }) {
  const words = useWords();
  return (
    <div className="answers">
      <h3>{words["duel.answers"]}</h3>
      <ul>
        {answers.map((answer) => (
          <li data-found={found.has(answer) || undefined} key={answer}>
            <h4 className="written">{words[`answer.${answer}`]}</h4>
            <p>{words[`answer.${answer}.rule`]}</p>
          </li>
        ))}
      </ul>
      <p className="note">{words["duel.note"]}</p>
    </div>
  );
}
