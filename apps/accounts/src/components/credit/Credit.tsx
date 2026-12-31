import type { OwnCredit } from "@shikanime-studio/accounts-sdk/own-credit";
import type { Arrival } from "../../lib/credit/arrival";
import { Badge } from "@astryxdesign/core/Badge";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { useAtomValue } from "@effect/atom-react";
import { costOf } from "@shikanime-studio/accounts-sdk/prices";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { nothingOwn } from "@shikanime-studio/foundation/failure";
import { FailureText } from "@shikanime-studio/foundation/failure-text";
import { getOrElse, isFailure } from "effect/reactivity/AsyncResult";
import { usePaymentArriving } from "../../hooks/usePaymentArriving";
import { useWords } from "../../i18n/messages";
import { creditAtom } from "../../lib/atoms";
import { moneyOf } from "../../lib/credit/money";
import { AddCredit } from "./AddCredit";
import { CreditEntries } from "./CreditEntries";

/** Kept for the 30 days that a month counts. */
const GB = 1_000_000_000;

const statusOf = {
  None: "credit.left",
  Arriving: "credit.arriving",
  Late: "credit.late",
} as const satisfies Record<Arrival["_tag"], string>;

type Open = Extract<OwnCredit, { _tag: "Open" }>;

/**
 * What someone has to pay with, for the few that this experiment is open to.
 * `paid` is the payment that they come back from.
 */
export function Credit({ paid }: { paid: string | undefined }) {
  const result = useAtomValue(creditAtom);
  // What was read before stays when it can't be read again.
  const credit = getOrElse(result, () => null);
  if (credit === null && isFailure(result))
    return <FailureText cause={result.cause} own={nothingOwn} />;
  return credit?._tag === "Open" ? (
    <OpenCredit credit={credit} paid={paid} />
  ) : null;
}

function OpenCredit({
  credit: { leftMicros, entries },
  paid,
}: {
  credit: Open;
  paid: string | undefined;
}) {
  const t = useWords();
  const left = moneyOf(leftMicros, useLanguage());
  return (
    <Card padding={5}>
      <section aria-label={t("credit")} className="flex flex-col gap-4">
        <div className="flex items-center gap-2">
          <Heading level={2}>{t("credit")}</Heading>
          <Badge label={t("credit.experiment")} variant="neutral" />
        </div>
        <Text role="status">
          {paid === undefined ? (
            t("credit.left", { left })
          ) : (
            <Arriving left={left} session={paid} />
          )}
        </Text>
        <AddCredit />
        <Text size="sm" color="secondary">
          {t("credit.test")}
        </Text>
        <Prices />
        {entries.length > 0 && <CreditEntries entries={entries} />}
      </section>
    </Card>
  );
}

/** What is left, once the payment that someone comes back from is in it. */
function Arriving({ left, session }: { left: string; session: string }) {
  const t = useWords();
  return t(statusOf[usePaymentArriving(session)._tag], { left });
}

/** What is paid for, past what is free. */
function Prices() {
  const t = useWords();
  const language = useLanguage();
  return (
    <ul className="flex flex-col gap-1">
      <li>
        <Text size="sm">
          {t("credit.storagePrice", {
            price: moneyOf(costOf("storage", 30 * GB), language),
          })}
        </Text>
      </li>
      <li>
        <Text size="sm">
          {t("credit.computePrice", {
            price: moneyOf(costOf("compute", 1000), language),
          })}
        </Text>
      </li>
    </ul>
  );
}
