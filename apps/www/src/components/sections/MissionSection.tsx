import { StudioKicker } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { Section } from "./Section";

const parts = ["dream", "work", "people"] as const;

/** What the studio is there for, in three questions. */
export function MissionSection() {
  const words = useWords();
  return (
    <Section id="mission">
      <StudioKicker>{words["mission.kicker"]}</StudioKicker>
      <h2 className="studio-display mission__title" id="mission-title">
        {words["mission.title"]}
        <span className="stop">{words["opening.stop"]}</span>
      </h2>
      <dl className="mission">
        {parts.map((part) => (
          <div className="mission__row" key={part}>
            <dt>{words[`mission.${part}`]}</dt>
            <dd>{words[`mission.${part}Text`]}</dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}
