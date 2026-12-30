import type { Caster } from "../../lib/danmaku";
import { useHydrated } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useWords } from "../../i18n/messages";
import { casters } from "../../lib/danmaku";
import { volley } from "../../lib/volley";
import { Card } from "./Card";

/** In milliseconds, until the brush is through a name. */
const written = 650;

/** Four cards without a name, which fly once somebody has written it. */
export function Cards() {
  const words = useWords();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [named, setNamed] = useState<ReadonlySet<Caster>>(() => new Set());
  const isReady = useHydrated();

  const call = (caster: Caster, card: Element) => {
    if (!canvasRef.current) return;
    const area = canvasRef.current.getBoundingClientRect();
    const box = card.getBoundingClientRect();
    const from = {
      left: box.left + box.width / 2 - area.left,
      top: box.top + box.height * 0.45 - area.top,
    };
    volley(canvasRef.current, caster, from, Math.max(480, area.width * 0.75));
  };
  const press = (caster: Caster, card: Element) => {
    if (named.has(caster)) {
      call(caster, card);
      return;
    }
    setNamed((before) => new Set(before).add(caster));
    setTimeout(call, written, caster, card);
  };
  const said =
    named.size === casters.length ? "all" : named.size > 0 ? "some" : "left";

  return (
    <section aria-labelledby="cards-title" className="cards" id="cards">
      <canvas aria-hidden="true" ref={canvasRef} />
      <div className="head">
        <h2 id="cards-title">{words["cards.title"]}</h2>
        <p>{words["cards.text"]}</p>
      </div>
      <ol>
        {casters.map((caster) => (
          <Card
            caster={caster}
            key={caster}
            name={isReady && (named.has(caster) ? "written" : "blank")}
            onPress={press}
          />
        ))}
      </ol>
      <p className="state" hidden={!isReady} role="status">
        {words[`cards.${said}`]}
      </p>
    </section>
  );
}
