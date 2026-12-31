import type { Change } from "../../whats-new/change";
import { StudioPicture } from "@shikanime-studio/design";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { byDay, dayIn } from "../../whats-new/change";

/** The changes, the newest day first. */
export function News({ changes }: { changes: readonly Change[] }) {
  const language = useLanguage();
  return (
    <div className="studio-changes">
      {byDay(changes).map(({ day, changes }) => (
        <section aria-labelledby={day} key={day}>
          <h2 className="studio-label studio-changes__day" id={day}>
            <time dateTime={day}>{dayIn(day, language)}</time>
          </h2>
          <ul className="studio-changes__list">
            {changes.map((change) => (
              <Note change={change} key={change.words.en.title} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function Note({ change: { words, picture } }: { change: Change }) {
  const language = useLanguage();
  const { title, text } = words[language];
  return (
    <li>
      <h3 className="studio-changes__title">{title}</h3>
      <p className="studio-changes__text">{text}</p>
      {picture ? (
        <StudioPicture
          alt={picture.alt[language]}
          className="studio-changes__picture"
          decoding="async"
          loading="lazy"
          src={picture.src}
        />
      ) : null}
    </li>
  );
}
