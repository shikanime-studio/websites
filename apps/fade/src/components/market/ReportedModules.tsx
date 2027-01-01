import type { Review } from "@shikanime-studio/fade-sdk/shared-module";
import { Button } from "@astryxdesign/core/Button";
import { useAtomSet } from "@effect/atom-react";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { Link } from "@tanstack/react-router";
import { useChange } from "../../hooks/sharing/useChange";
import { useWords } from "../../i18n/messages";
import { Market } from "../../lib/market/market-atoms";
import { Client } from "../../rpc/client";
import { StopModule } from "./StopModule";

/** What people find wrong with modules, and what to do about it. */
export function ReportedModules({ reported }: Pick<Review, "reported">) {
  const t = useWords();
  if (reported.length === 0) return null;
  return (
    <section className="flex flex-col gap-1">
      <h2 className="studio-label m-0">{t("market.reports")}</h2>
      <ul aria-label={t("market.reports")} className="m-0 list-none p-0">
        {reported.map((report) => (
          <Reported key={report.module} report={report} />
        ))}
      </ul>
    </section>
  );
}

function Reported({
  report: { module, name, reasons },
}: {
  report: Review["reported"][number];
}) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  const dismiss = useAtomSet(Client.mutation("dismissReports"), {
    mode: "promiseExit",
  });
  const { change, isChanging } = useChange();
  return (
    <li
      aria-label={name}
      className="border-border flex flex-wrap items-center gap-3 border-b py-2"
    >
      <div className="min-w-0 flex-1 basis-60">
        <Link
          className="flex min-h-11 items-center font-medium underline sm:min-h-0"
          params={{ module }}
          to="/modules/$module"
        >
          {name}
        </Link>
        <p className="studio-setting__hint m-0 wrap-anywhere whitespace-pre-line">
          {reasons.join("\n")}
        </p>
      </div>
      <Button
        isLoading={isChanging}
        label={t("market.dismiss", { name })}
        size="sm"
        variant="secondary"
        {...onlineOnly}
        onClick={() =>
          void change(() =>
            dismiss({ payload: { module }, reactivityKeys: Market }),
          )
        }
      >
        {t("market.dismissShort")}
      </Button>
      <StopModule module={module} name={name} />
    </li>
  );
}
