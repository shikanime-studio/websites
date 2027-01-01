import type { ReportedItemType } from "@shikanime-studio/reiya-sdk/own-merch";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { useAtomSet } from "@effect/atom-react";
import { StudioBlockLoading, StudioStatus } from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { Loaded } from "@shikanime-studio/foundation/loading/loaded";
import { NotLoaded } from "@shikanime-studio/foundation/loading/not-loaded";
import { useChange } from "@shikanime-studio/foundation/use-change";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { useMerchRefusal } from "../../hooks/useMerchRefusal";
import { useWords } from "../../i18n/messages";
import { reportedAtom, ReportKeys, settleReportsAtom } from "../../rpc/client";

/** What people reported and what was taken down, for the admins. */
export function ReportsPage() {
  const t = useWords();
  const refusal = useMerchRefusal();
  return (
    <Loaded
      atom={reportedAtom}
      failed={(unread) => <NotLoaded {...unread} own={refusal} />}
      waiting={<StudioBlockLoading height={240} />}
    >
      {(reported) =>
        reported.length === 0 ? (
          <EmptyState title={t("report.none")} />
        ) : (
          <ul className="flex max-w-2xl flex-col gap-3">
            {reported.map((item) => (
              <Reported item={item} key={item.id} />
            ))}
          </ul>
        )
      }
    </Loaded>
  );
}

function Reported({ item }: { item: ReportedItemType }) {
  const { artist, id, name, reasons, state } = item;
  const t = useWords();
  return (
    <li className="border-border flex flex-col gap-3 border p-4">
      <div className="flex flex-wrap items-center gap-3">
        {state === "shown" ? (
          <RouterLink
            className="min-w-0 font-semibold break-words underline"
            href={`/items/${id}`}
          >
            {name}
          </RouterLink>
        ) : (
          <span className="min-w-0 font-semibold break-words">{name}</span>
        )}
        <span className="text-secondary flex-1">{artist}</span>
        {state === "takenDown" && (
          <StudioStatus light="off">{t("own.takenDown")}</StudioStatus>
        )}
      </div>
      {reasons.map((reason) => (
        <p className="break-words whitespace-pre-line" key={reason}>
          {reason}
        </p>
      ))}
      <Settle item={item} />
    </li>
  );
}

function Settle({ item: { id, state } }: { item: ReportedItemType }) {
  const t = useWords();
  const refusal = useMerchRefusal();
  const onlineOnly = useOnlineOnly();
  const { change, isChanging } = useChange();
  const settle = useAtomSet(settleReportsAtom, { mode: "promiseExit" });
  const put = (next: ReportedItemType["state"]) => () =>
    void change(
      () =>
        settle({ payload: { id, state: next }, reactivityKeys: ReportKeys }),
      refusal,
    );
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        isDisabled={isChanging}
        label={t(state === "shown" ? "report.keep" : "report.showAgain")}
        onClick={put("shown")}
        variant="secondary"
        {...onlineOnly}
      />
      {state === "shown" && (
        <Button
          isLoading={isChanging}
          label={t("report.takeDown")}
          onClick={put("takenDown")}
          variant="primary"
          {...onlineOnly}
        />
      )}
    </div>
  );
}
