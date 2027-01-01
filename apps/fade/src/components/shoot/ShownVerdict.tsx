import { Text } from "@astryxdesign/core/Text";
import { useAtomMount, useAtomValue } from "@effect/atom-react";
import { useWords } from "../../i18n/messages";
import { faultsOf } from "../../lib/shoot/faults";
import { rememberShootAtom } from "../../lib/shoot/findings-atoms";
import { outOfHundred } from "../../lib/shoot/quality";
import { shownFindingsAtom } from "../../lib/shoot/shoot-atoms";

/** What was found in the photo on screen. */
export function ShownVerdict() {
  const t = useWords();
  useAtomMount(rememberShootAtom);
  const shown = useAtomValue(shownFindingsAtom);
  if (!shown) return null;
  const { findings, others, quality } = shown;
  const said = [
    ...faultsOf(findings).map(({ words }) => t(words)),
    ...(others > 0 ? [t("sort.isLike", { count: others })] : []),
  ];
  return (
    <div
      role="group"
      aria-label={t("sort.this")}
      className="flex flex-col gap-1"
    >
      <Text type="supporting">{t("sort.this")}</Text>
      {(said.length > 0 ? said : [t("sort.fine")]).map((line) => (
        <Text key={line} as="p">
          {line}
        </Text>
      ))}
      {quality !== undefined && (
        <Text as="p">
          {t("sort.quality", { quality: outOfHundred(quality) })}
        </Text>
      )}
    </div>
  );
}
