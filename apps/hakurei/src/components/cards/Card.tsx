import type { Caster } from "../../lib/danmaku";
import { StudioPicture } from "@shikanime-studio/design";
import { useRef } from "react";
import cirno from "../../assets/people/cirno.webp?h=440&withoutEnlargement";
import marisa from "../../assets/people/marisa.webp?h=440&withoutEnlargement";
import reimu from "../../assets/people/reimu.webp?h=440&withoutEnlargement";
import remilia from "../../assets/people/remilia.webp?h=440&withoutEnlargement";
import { useWords } from "../../i18n/messages";

const people = { cirno, marisa, reimu, remilia };

export function Card({
  caster,
  name,
  onPress,
}: {
  caster: Caster;
  /**
   * Whether its name is on it. It is `false` before the page is ready, which
   * comes with the names, for whoever cannot run this.
   */
  name: "blank" | "written" | false;
  onPress: (caster: Caster, card: Element) => void;
}) {
  const words = useWords();
  const cardRef = useRef<HTMLLIElement>(null);
  const called = words[`card.${caster}`];
  return (
    <li data-name={name || undefined} ref={cardRef}>
      <p className="who">{words[`who.${caster}`]}</p>
      <StudioPicture
        alt=""
        className="person"
        decoding="async"
        height={440}
        loading="lazy"
        src={people[caster]}
      />
      <p
        className="called written"
        {...(name && {
          role: "img",
          "aria-label": name === "written" ? called : words["cards.blank"],
        })}
      >
        {called}
      </p>
      <button
        className="key"
        hidden={!name}
        onClick={() => cardRef.current && onPress(caster, cardRef.current)}
        type="button"
      >
        <span className="does">
          {words[name === "written" ? "cards.call" : "cards.write"]}
        </span>
        <span className="whose">{words[`who.${caster}`]}</span>
      </button>
    </li>
  );
}
