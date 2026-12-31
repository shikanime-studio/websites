import { StudioLeavingLink } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import shrine from "../../assets/scenes/gate.webp?w=960;1920&format=avif;webp&withoutEnlargement&as=picture";
import { useWords } from "../../i18n/messages";
import { game, source } from "../../lib/addresses";
import { Scene } from "../pictures/Scene";
import { Torii } from "./Torii";

/** Scrolling walks through the gate, where the browser can do that. */
export function Gate() {
  const words = useWords();
  return (
    <section className="gate">
      <div className="view">
        <Scene
          className="land"
          isFirst
          picture={shrine}
          sizes="(orientation: portrait) 180vh, 100vw"
        />
        <div className="dusk" />
        <Torii />
        <div className="words">
          <h1 className="written">{game}</h1>
          <p className="lede">{words["gate.lede"]}</p>
          <p className="ways">
            <RouterLink className="key" href="#duel">
              {words["gate.play"]}
            </RouterLink>
            <StudioLeavingLink className="quiet-link" href={source}>
              {words.code}
            </StudioLeavingLink>
            <span>{words["gate.state"]}</span>
          </p>
        </div>
      </div>
      <p className="premise">{words["gate.premise"]}</p>
    </section>
  );
}
