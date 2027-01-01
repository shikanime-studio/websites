import type { MessageKey } from "../../i18n/messages";
import type { Offer, Offered } from "../../lib/ask/offers";
import type { Draft } from "../../lib/making/drafts";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomSet } from "@effect/atom-react";
import { Capability } from "@shikanime-studio/modules";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useMemo } from "react";
import { useWords } from "../../i18n/messages";
import { dropOfferAtom, keepOfferAtom } from "../../lib/ask/offer-atoms";
import { mayIn } from "../../lib/live/capability-words";
import { LiveCode } from "../live/LiveCode";
import { LiveTools } from "../live/LiveTools";
import { ContentText } from "../market/ContentText";
import { CardPicture } from "../plugins/CardPicture";

const titleIn = (t: ReturnType<typeof useWords>, offered: Offered): string => {
  switch (offered._tag) {
    case "Effect":
      return t("offer.effect", { name: offered.effect.declaration.label });
    case "Skill":
      return t("offer.skill", { name: offered.skill.title });
    case "Module":
      return t("offer.live", { name: offered.live.declaration.label });
  }
};

/** What the assistant made: shown on the photo, and the person's to keep. */
export function AskOffer({ offer }: { offer: Offer }) {
  const t = useWords();
  const { offered, said } = offer;
  const title = titleIn(t, offered);
  return (
    <div
      aria-label={title}
      className="bg-muted flex w-full flex-col gap-3 p-3"
      role="group"
    >
      <p className="m-0 font-medium wrap-anywhere">{title}</p>
      {offered._tag === "Effect" && <MadeEffect made={offered} />}
      {offered._tag === "Module" && <MadeModule made={offered} />}
      {offered._tag === "Skill" && (
        <pre className="m-0 max-h-48 overflow-auto text-xs whitespace-pre-wrap">
          {offered.skill.instructions}
        </pre>
      )}
      <p className="m-0 text-sm wrap-anywhere">{said}</p>
      <Decide offer={offer} />
      {offered._tag === "Effect" && (
        <ContentText content={{ _tag: "effect", source: offered.source }} />
      )}
      {offered._tag === "Module" && <LiveCode source={offered.live.source} />}
    </div>
  );
}

const KeptWords: Record<Offered["_tag"], MessageKey> = {
  ...{ Effect: "offer.keptEffect", Skill: "offer.keptSkill" },
  Module: "offer.keptLive",
};

/** What it will ask for, which keeping it does not allow yet. */
function MadeModule({ made }: { made: Extract<Offered, { _tag: "Module" }> }) {
  const t = useWords();
  const { needs } = made.live.declaration;
  return (
    <div className="text-sm">
      <p className="m-0">
        {t(needs.length === 0 ? "live.mayNothing" : "offer.asks")}
      </p>
      {needs.length > 0 && (
        <ul className="m-0 pl-5">
          {needs.map((capability) => (
            <li key={Capability.keyOf(capability)}>{mayIn(t, capability)}</li>
          ))}
        </ul>
      )}
      <LiveTools live={made.live} />
    </div>
  );
}

function MadeEffect({ made }: { made: Extract<Offered, { _tag: "Effect" }> }) {
  const { effect, shown } = made;
  const { id, label } = effect.declaration;
  // The picture is drawn once for each of these.
  const tried = useMemo(
    (): Draft["tried"] => ({ _tag: "own", id, effect, shown }),
    [id, effect, shown],
  );
  return <CardPicture name={label} onOpen={() => {}} tried={tried} />;
}

/** One line high, before and after. */
function Decide({ offer: { id, state, offered } }: { offer: Offer }) {
  const t = useWords();
  const [keeping, keep] = useAtom(keepOfferAtom(id));
  const drop = useAtomSet(dropOfferAtom);
  const hasFailed = AsyncResult.isFailure(keeping) && !keeping.waiting;
  return (
    <>
      <div className="flex min-h-8 items-center gap-2" role="status">
        {state === "open" ? (
          <>
            <Button
              isLoading={keeping.waiting}
              label={t("making.keep")}
              onClick={() => keep()}
              size="sm"
              variant="primary"
            />
            <Button
              isDisabled={keeping.waiting}
              label={t("making.undo")}
              onClick={() => drop(id)}
              size="sm"
              variant="secondary"
            />
          </>
        ) : (
          <Text type="supporting">
            {t(state === "kept" ? KeptWords[offered._tag] : "offer.dropped")}
          </Text>
        )}
      </div>
      {hasFailed && (
        <div role="alert">
          <Text type="supporting">{t("offer.failed")}</Text>
        </div>
      )}
    </>
  );
}
