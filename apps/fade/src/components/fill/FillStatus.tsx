import type { FillHurdle } from "../../lib/fill/fill-atoms";
import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useFillProblem } from "../../hooks/fill/useFillProblem";
import { useDollars } from "../../i18n/amounts";
import { useWords } from "../../i18n/messages";
import {
  fillAtom,
  fillModelAtom,
  fillPriceAtom,
} from "../../lib/fill/fill-atoms";

/** Who gets the picture and what it costs, and then what came of it. */
export function FillStatus({
  id,
  hurdle,
  layer,
}: {
  id: string;
  hurdle: FillHurdle | null;
  layer: string;
}) {
  const t = useWords();
  const dollars = useDollars();
  const result = useAtomValue(fillAtom);
  const problem = useFillProblem(result);
  const last = AsyncResult.getOrElse(result, () => null);

  const said = () => {
    if (result.waiting) return t("fill.working");
    if (hurdle) return t(`fill.hurdle.${hurdle}`);
    if (problem) return problem;
    const cost = last?.layer === layer ? last.cost : null;
    return cost === null ? "" : t("fill.cost", { price: dollars(cost) });
  };
  return (
    <div id={id} className="flex flex-col gap-1">
      <div role="status" className="min-h-5">
        <Text type="supporting">{said()}</Text>
      </div>
      <SentText />
    </div>
  );
}

function SentText() {
  const t = useWords();
  const dollars = useDollars();
  const model = useAtomValue(fillModelAtom);
  const price = AsyncResult.getOrElse(
    useAtomValue(fillPriceAtom(model?.id ?? "")),
    () => null,
  );
  if (!model) return null;
  return (
    <Text type="supporting">
      {t("fill.sent", { model: model.name })}{" "}
      {price === null
        ? t("fill.priceUnknown")
        : t("fill.price", { price: dollars(price) })}
    </Text>
  );
}
