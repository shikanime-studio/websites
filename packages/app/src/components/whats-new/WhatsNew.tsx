import type { Change } from "../../whats-new/change";
import { StudioPageHeader } from "@shikanime-studio/design";
import { useLanguage, useStudioWords } from "@shikanime-studio/design/i18n";
import { byDay, dayIn, WhatsNewPath } from "../../whats-new/change";
import { GuideFrame } from "../guide/GuideFrame";

/** The page that says what changed in an app, the last one of its guide. */
export function WhatsNew({ changes }: { changes: readonly Change[] }) {
  const words = useStudioWords();
  const language = useLanguage();
  return (
    <GuideFrame path={WhatsNewPath}>
      <StudioPageHeader title={words.whatsNew} />
      <div className="studio-changes">
        {byDay(changes).map(({ day, changes }) => (
          <section aria-labelledby={day} key={day}>
            <h2 className="studio-label studio-changes__day" id={day}>
              <time dateTime={day}>{dayIn(day, language)}</time>
            </h2>
            <ul className="studio-changes__list">
              {changes.map(({ words }) => (
                <li key={words.en.title}>
                  <h3 className="studio-changes__title">
                    {words[language].title}
                  </h3>
                  <p className="studio-changes__text">{words[language].text}</p>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </GuideFrame>
  );
}
