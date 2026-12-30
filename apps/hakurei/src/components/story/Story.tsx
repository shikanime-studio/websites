import { useWords } from "../../i18n/messages";

const chapters = ["first", "second", "third"] as const;

export function Story() {
  const words = useWords();
  return (
    <section aria-labelledby="story-title" className="story" id="story">
      <div className="head">
        <h2 id="story-title">{words["story.title"]}</h2>
        <p>{words["story.text"]}</p>
      </div>
      <ol>
        {chapters.map((chapter) => (
          <li key={chapter}>
            <h3 className="written">{words[`story.${chapter}`]}</h3>
            <p>{words[`story.${chapter}.about`]}</p>
          </li>
        ))}
        <li className="blank">
          <h3 className="written">{words["story.fourth"]}</h3>
          <p>{words["story.fourth.about"]}</p>
        </li>
      </ol>
    </section>
  );
}
