import { useWords } from "../../i18n/messages";

const terms = ["peace", "time", "open", "pair", "price", "new"] as const;

export function Terms() {
  const words = useWords();
  return (
    <section aria-labelledby="terms-title" className="terms">
      <div>
        <h2 id="terms-title">{words["terms.title"]}</h2>
        <dl>
          {terms.map((term) => (
            <div key={term}>
              <dt>{words[`terms.${term}`]}</dt>
              <dd>{words[`terms.${term}.about`]}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
