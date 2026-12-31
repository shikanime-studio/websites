import type { TroubleWords } from "./TroubleText";
import { useRef } from "react";
import { useStudioWords } from "../../i18n/words";
import { WarningIcon } from "../icons/WarningIcon";
import { PanelBubble } from "../navigation/PanelBubble";
import { TroubleText } from "./TroubleText";

export interface Trouble extends TroubleWords {
  id: string;
}

/**
 * The warning sign of a header. It is there only while something is wrong, and
 * opens the list of it. What others did is for the bell, not for this.
 */
export function StudioAttention({
  troubles,
}: {
  troubles: readonly Trouble[];
}) {
  return (
    <>
      {/* It is always there, as only what changes in it is read out. */}
      <span className="studio-attention__said" role="status">
        {troubles.map(({ what }) => what).join(" ")}
      </span>
      {troubles.length > 0 && <AttentionKey troubles={troubles} />}
    </>
  );
}

function AttentionKey({ troubles }: { troubles: readonly Trouble[] }) {
  const words = useStudioWords();
  const keyRef = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        aria-label={`${words.attention}: ${String(troubles.length)}`}
        className="studio-news__key studio-attention__key"
        popoverTarget="studio-attention"
        ref={keyRef}
        type="button"
      >
        <WarningIcon />
      </button>
      <div
        aria-label={words.attention}
        className="studio-news"
        id="studio-attention"
        popover="auto"
        role="dialog"
      >
        <header className="studio-news__top">
          <h2 className="studio-news__title">{words.attention}</h2>
        </header>
        <ul className="studio-news__list">
          {troubles.map(({ id, ...trouble }) => (
            <li className="studio-attention__item" key={id}>
              <WarningIcon />
              <TroubleText {...trouble} />
            </li>
          ))}
        </ul>
      </div>
      <PanelBubble keyRef={keyRef} label={words.attention} />
    </>
  );
}
