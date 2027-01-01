import type { Offer, Offered } from "../../lib/ask/offers";
import type { Draft } from "../../lib/making/drafts";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useAtom, useAtomSet } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useMemo } from "react";
import { useWords } from "../../i18n/messages";
import { dropOfferAtom, keepOfferAtom } from "../../lib/ask/offer-atoms";
import { ContentText } from "../market/ContentText";
import { CardPicture } from "../plugins/CardPicture";

/** What the assistant made: shown on the photo, and the person's to keep. */
export function AskOffer({ offer }: { offer: Offer }) {
  const t = useWords();
  const { offered, said } = offer;
  const title =
    offered._tag === "Effect"
      ? t("offer.effect", { name: offered.effect.declaration.label })
      : t("offer.skill", { name: offered.skill.title });
  return (
    <div
      aria-label={title}
      className="bg-muted flex w-full flex-col gap-3 p-3"
      role="group"
    >
      <p className="m-0 font-medium wrap-anywhere">{title}</p>
      {offered._tag === "Effect" ? (
        <MadeEffect made={offered} />
      ) : (
        <pre className="m-0 max-h-48 overflow-auto text-xs whitespace-pre-wrap">
          {offered.skill.instructions}
        </pre>
      )}
      <p className="m-0 text-sm wrap-anywhere">{said}</p>
      <Decide offer={offer} />
      {offered._tag === "Effect" && (
        <ContentText content={{ _tag: "effect", source: offered.source }} />
      )}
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
  const kept =
    offered._tag === "Effect" ? "offer.keptEffect" : "offer.keptSkill";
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
            {t(state === "kept" ? kept : "offer.dropped")}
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
