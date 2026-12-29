import type { ReactNode } from "react";
import { useWords } from "../../i18n/messages";
import { BrowserTable } from "./BrowserTable";
import { CopyReport } from "./CopyReport";
import { FeatureList } from "./FeatureList";

/** What Fade can do in this browser, and which other browser can do more. */
export function CompatibilitySettings() {
  const t = useWords();
  return (
    <>
      <Part title={t("compat.here")} hint={t("compat.why")}>
        <FeatureList />
        <CopyReport />
      </Part>
      <Part title={t("compat.others")} hint={t("compat.othersWhy")}>
        <BrowserTable />
        <p className="studio-setting__hint mt-3">{t("compat.othersSome")}</p>
      </Part>
    </>
  );
}

function Part({
  title,
  hint,
  children,
}: {
  title: string;
  hint: string;
  children: ReactNode;
}) {
  return (
    <div className="mt-4 [&+&]:mt-8">
      <h3 className="studio-setting__name m-0 text-base">{title}</h3>
      <p className="studio-setting__hint">{hint}</p>
      {children}
    </div>
  );
}
