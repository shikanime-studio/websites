import type { ReactNode } from "react";
import type { Finding } from "../../lib/compatibility/checks";
import type { Feature } from "../../lib/compatibility/features";
import { useAtomValue } from "@effect/atom-react";
import { formattingTag, useLanguage } from "@shikanime-studio/design/i18n";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { Check, Ellipsis, X } from "lucide-react";
import { useId } from "react";
import { useWords } from "../../i18n/messages";
import { findingAtom } from "../../lib/compatibility/compatibility-atoms";
import { Features } from "../../lib/compatibility/features";

/** What was tried in this browser, and what to do where it can't. */
export function FeatureList() {
  const t = useWords();
  return (
    <ul
      aria-label={t("compat.here")}
      className="divide-border border-border m-0 list-none divide-y border-b p-0"
    >
      {Features.map((feature) => (
        <FeatureRow key={feature} feature={feature} />
      ))}
    </ul>
  );
}

function FeatureRow({ feature }: { feature: Feature }) {
  const t = useWords();
  const name = useId();
  const result = useAtomValue(findingAtom(feature));
  const finding = AsyncResult.getOrElse(result, () => null);
  return (
    <li
      aria-labelledby={name}
      className="grid gap-x-8 gap-y-2 py-4 sm:grid-cols-[1fr_10rem]"
    >
      <div>
        <h3 id={name} className="m-0 text-base font-medium">
          {t(`compat.${feature}`)}
        </h3>
        <p className="text-secondary m-0 mt-1 text-sm">
          {t(`compat.${feature}.for`)}
        </p>
        {finding && <Remark finding={finding} />}
      </div>
      <Status finding={finding} />
    </li>
  );
}

function Remark({ finding }: { finding: Finding }) {
  const t = useWords();
  const number = new Intl.NumberFormat(formattingTag[useLanguage()]);
  if (!finding.isWorking) {
    return <p className="m-0 mt-2 text-sm">{t(finding.advice)}</p>;
  }
  if (finding.largestSide === undefined) return null;
  return (
    <p className="text-secondary m-0 mt-1 text-sm">
      {t("compat.edits.size", { size: number.format(finding.largestSide) })}
    </p>
  );
}

function Status({ finding }: { finding: Finding | null }) {
  const t = useWords();
  const [icon, words]: [ReactNode, string] =
    finding === null
      ? [
          <Ellipsis key="icon" aria-hidden className="h-4 w-4" />,
          t("compat.checking"),
        ]
      : finding.isWorking
        ? [
            <Check key="icon" aria-hidden className="h-4 w-4" />,
            t("compat.works"),
          ]
        : [
            <X key="icon" aria-hidden className="h-4 w-4" />,
            t("compat.lacking"),
          ];
  return (
    <p className="m-0 flex items-center gap-2 text-sm font-medium max-sm:-order-1 sm:self-start">
      {icon}
      {words}
    </p>
  );
}
