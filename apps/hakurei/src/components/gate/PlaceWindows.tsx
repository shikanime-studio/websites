import type { Seen } from "../../lib/places";
import type { Picture } from "../pictures/Scene";
import lake from "../../assets/scenes/lake.webp?w=960;1600&format=avif;webp&as=picture";
import netherworld from "../../assets/scenes/netherworld.webp?w=960;1600&format=avif;webp&as=picture";
import shrine from "../../assets/scenes/shrine.webp?w=960;1600&format=avif;webp&as=picture";
import village from "../../assets/scenes/village.webp?w=960;1600&format=avif;webp&as=picture";
import { messages, useWords } from "../../i18n/messages";
import { seen } from "../../lib/places";
import { Scene } from "../pictures/Scene";

const scenes: Record<Seen, Picture> = { lake, netherworld, shrine, village };

/** The same for both pictures of a place, so that it is only loaded once. */
const sizes = "(max-width: 56rem) 150vw, 100vw";

/** Each place, of which the styles show the one that `PlaceChoice` names. */
export function PlaceWindows() {
  return seen.map((place, index) => (
    <PlaceWindow isFirst={index === 0} key={place} place={place} />
  ));
}

function PlaceWindow({ place, isFirst }: { place: Seen; isFirst: boolean }) {
  const words = useWords();
  const picture = { isFirst, picture: scenes[place], sizes };
  return (
    <div className="place" data-place={place}>
      <div className="around">
        <Scene {...picture} />
      </div>
      <div className="window">
        <Scene {...picture} />
      </div>
      {/* Japanese in every language, as it is on the signs there. */}
      <span aria-hidden="true" className="sign" lang="ja">
        {messages.ja[`land.${place}`]}
      </span>
      <p className="about">
        <b>{words[`land.${place}`]}</b>
        <span>{words[`land.${place}.about`]}</span>
      </p>
    </div>
  );
}
