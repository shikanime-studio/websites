import { StudioPicture } from "@shikanime-studio/design";
import cubes from "../../assets/shikanime-studio-logo.webp";
import { useWords } from "../../i18n/messages";

/** The opening: the painted logo, and what the studio is about. */
export function ManifestoSection() {
  const words = useWords();
  return (
    <section
      aria-labelledby="manifesto-title"
      className="studio-shell manifesto"
      data-section
      id="home"
    >
      <StudioPicture
        alt=""
        className="manifesto__cubes"
        fetchPriority="high"
        height={439}
        src={cubes}
        width={512}
      />
      <div className="manifesto__words">
        <h1 className="studio-display manifesto__title" id="manifesto-title">
          {words["opening.first"]}
          <br />
          {words["opening.second"]}
          <span className="stop">{words["opening.stop"]}</span>
        </h1>
        <p className="manifesto__lede">{words["opening.lead"]}</p>
        <a
          className="studio-key studio-key--signal manifesto__key"
          href="#mission"
        >
          {words["mission.kicker"]} <span aria-hidden="true">↓</span>
        </a>
      </div>
    </section>
  );
}
