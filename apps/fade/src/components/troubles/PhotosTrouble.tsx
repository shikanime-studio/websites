import type { Trouble } from "../../lib/troubles/troubles";
import { TroubleKey, TroubleText } from "@shikanime-studio/design";
import { useId } from "react";
import { useTroublesIn } from "../../hooks/troubles/useTroublesIn";
import { useWords } from "../../i18n/messages";
import { inOneText } from "../../lib/troubles/troubles";

/** What is wrong with the photos, as one label in the bar above them. */
export function PhotosTrouble({ isShort = false }: { isShort?: boolean }) {
  const t = useWords();
  const told = useTroublesIn()("preview").filter((one) => !one.isToldThere);
  return (
    // It is always there, as only what changes in it is read out.
    <div role="status" aria-label={t("problems")} className="flex min-w-0">
      {told.length > 0 && <OneLabel isShort={isShort} troubles={told} />}
    </div>
  );
}

function OneLabel({
  troubles,
  isShort,
}: {
  troubles: readonly Trouble[];
  isShort: boolean;
}) {
  const t = useWords();
  const id = useId();
  const said = inOneText(troubles);
  const [first, second] = troubles;
  const label =
    first && !second
      ? first.label
      : t("problems.count", { count: troubles.length });
  return (
    <div data-trouble className="flex min-w-0">
      <TroubleKey describedBy={id} isShort={isShort} label={label} what={label}>
        <div className="flex flex-col gap-3">
          {troubles.map(({ id, what, help, link, actions }) => (
            <TroubleText
              key={id}
              what={what}
              link={link}
              actions={actions}
              {...(help !== undefined && { help })}
            />
          ))}
        </div>
      </TroubleKey>
      <span hidden id={id}>
        {said}
      </span>
    </div>
  );
}
