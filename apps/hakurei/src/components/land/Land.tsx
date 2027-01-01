import type { Place } from "../../lib/places";
import type { Picture } from "../pictures/Scene";
import { useHydrated } from "@tanstack/react-router";
import { useRef } from "react";
import bamboo from "../../assets/scenes/bamboo.webp?w=960;1600&format=avif;webp&as=picture";
import forest from "../../assets/scenes/forest.webp?w=960;1600&format=avif;webp&as=picture";
import hell from "../../assets/scenes/hell.webp?w=960;1600&format=avif;webp&as=picture";
import lake from "../../assets/scenes/lake.webp?w=960;1600&format=avif;webp&as=picture";
import mansion from "../../assets/scenes/mansion.webp?w=960;1600&format=avif;webp&as=picture";
import mountain from "../../assets/scenes/mountain.webp?w=960;1600&format=avif;webp&as=picture";
import muenzuka from "../../assets/scenes/muenzuka.webp?w=960;1600&format=avif;webp&as=picture";
import netherworld from "../../assets/scenes/netherworld.webp?w=960;1600&format=avif;webp&as=picture";
import shrine from "../../assets/scenes/shrine.webp?w=960;1600&format=avif;webp&as=picture";
import village from "../../assets/scenes/village.webp?w=960;1600&format=avif;webp&as=picture";
import { useTurns } from "../../hooks/useTurns";
import { messages, useWords } from "../../i18n/messages";
import { places } from "../../lib/places";
import { Scene } from "../pictures/Scene";

const scenes: Record<Place, Picture> = {
  bamboo,
  forest,
  hell,
  lake,
  mansion,
  mountain,
  muenzuka,
  netherworld,
  shrine,
  village,
};

/** The regions, in a row of leaning panes that one moves to the side. */
export function Land() {
  const words = useWords();
  const scrollRef = useRef<HTMLDivElement>(null);
  const turns = useTurns(scrollRef);
  return (
    <section aria-labelledby="land-title" className="land-roll" id="land">
      <div className="head">
        <h2 id="land-title">{words["land.title"]}</h2>
        <p>{words["land.text"]}</p>
      </div>
      <div
        aria-label={words["land.scroll"]}
        className="scroll"
        ref={scrollRef}
        role="region"
        // The keyboard scrolls what is focused.
        // eslint-disable-next-line a11y/plain-tabindex
        tabIndex={0}
      >
        <ol>
          {places.map((place) => (
            <Region key={place} place={place} />
          ))}
        </ol>
      </div>
      <Turns {...turns} />
    </section>
  );
}

function Region({ place }: { place: Place }) {
  const words = useWords();
  return (
    <li>
      <Scene picture={scenes[place]} sizes="57rem" />
      <span aria-hidden="true" className="sign" lang="ja">
        {messages.ja[`land.${place}`]}
      </span>
      <div className="slip">
        <div>
          <h3>{words[`land.${place}`]}</h3>
          <p>{words[`land.${place}.about`]}</p>
        </div>
      </div>
    </li>
  );
}

/** The keys that move it, for who does not scroll. */
function Turns({ isFirst, isLast, turn }: ReturnType<typeof useTurns>) {
  const words = useWords();
  return (
    <p className="turns" hidden={!useHydrated()}>
      <button
        className="key"
        disabled={isFirst}
        onClick={() => {
          turn("back");
        }}
        type="button"
      >
        {words["land.previous"]}
      </button>
      <button
        className="key"
        disabled={isLast}
        onClick={() => {
          turn("onward");
        }}
        type="button"
      >
        {words["land.next"]}
      </button>
    </p>
  );
}
