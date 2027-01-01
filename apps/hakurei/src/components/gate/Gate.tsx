import { StudioLeavingLink } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { useWords } from "../../i18n/messages";
import { game, source } from "../../lib/addresses";
import { PlaceChoice } from "./PlaceChoice";
import { PlaceWindows } from "./PlaceWindows";

/** What the game is, beside a round window onto one of its places. */
export function Gate() {
  const words = useWords();
  return (
    <section className="gate">
      <div className="view">
        <PlaceWindows />
        <div className="words">
          <h1>{game}</h1>
          <p className="lede">{words["gate.lede"]}</p>
          <p className="ways">
            <RouterLink className="key" href="#duel">
              {words["gate.play"]}
            </RouterLink>
            <StudioLeavingLink className="quiet-link" href={source}>
              {words.code}
            </StudioLeavingLink>
          </p>
          <p className="state">{words["gate.state"]}</p>
        </div>
        <PlaceChoice />
      </div>
      <p className="premise">{words["gate.premise"]}</p>
    </section>
  );
}
