import type { Seen } from "../../lib/places";
import type { Picture } from "../pictures/Scene";
import lake from "../../assets/scenes/lake.webp?w=240;480&format=avif;webp&as=picture";
import netherworld from "../../assets/scenes/netherworld.webp?w=240;480&format=avif;webp&as=picture";
import shrine from "../../assets/scenes/shrine.webp?w=240;480&format=avif;webp&as=picture";
import village from "../../assets/scenes/village.webp?w=240;480&format=avif;webp&as=picture";
import { useWords } from "../../i18n/messages";
import { seen } from "../../lib/places";
import { Scene } from "../pictures/Scene";

const pictures: Record<Seen, Picture> = { lake, netherworld, shrine, village };

/**
 * Chooses the place behind the window. The styles read which one is chosen, so
 * that it also works before the scripts are there, and without them.
 */
export function PlaceChoice() {
  const words = useWords();
  return (
    <fieldset className="choice">
      <legend>{words["gate.places"]}</legend>
      {seen.map((place, index) => (
        <label key={place}>
          <input
            defaultChecked={index === 0}
            name="place"
            type="radio"
            value={place}
          />
          <span className="thumb">
            <Scene isFirst picture={pictures[place]} sizes="11rem" />
          </span>
          <span>{words[`land.${place}`]}</span>
        </label>
      ))}
    </fieldset>
  );
}
