import type { Finding } from "../../lib/compatibility/checks";
import type { Feature } from "../../lib/compatibility/features";
import { Badge } from "@astryxdesign/core/Badge";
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
      className="flex items-start justify-between gap-4 py-3"
    >
      <div>
        <h4 id={name} className="m-0 text-base font-medium">
          {t(`compat.${feature}`)}
        </h4>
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

const States = {
  checking: { icon: Ellipsis, variant: "neutral", words: "compat.checking" },
  works: { icon: Check, variant: "success", words: "compat.works" },
  lacking: { icon: X, variant: "error", words: "compat.lacking" },
} as const;

const stateOf = (finding: Finding | null): keyof typeof States => {
  if (finding === null) return "checking";
  return finding.isWorking ? "works" : "lacking";
};

/** Green or red, and in words for those who can't tell them apart. */
function Status({ finding }: { finding: Finding | null }) {
  const t = useWords();
  const { icon: Icon, variant, words } = States[stateOf(finding)];
  return (
    <Badge
      className="shrink-0"
      icon={<Icon aria-hidden className="h-3.5 w-3.5" />}
      label={t(words)}
      variant={variant}
    />
  );
}
