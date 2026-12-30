import type { Finding } from "../../lib/compatibility/checks";
import type { Feature } from "../../lib/compatibility/features";
import { Button } from "@astryxdesign/core/Button";
import { RegistryContext } from "@effect/atom-react";
import { isSuccess } from "effect/reactivity/AsyncResult";
import { Copy } from "lucide-react";
import { use } from "react";
import { useCopyText } from "../../hooks/useCopyText";
import { useWords } from "../../i18n/messages";
import { findingAtom } from "../../lib/compatibility/compatibility-atoms";
import { Features } from "../../lib/compatibility/features";
import { reportOf } from "../../lib/compatibility/report";

/** What was found here, to paste where one asks for help. */
export function CopyReport() {
  const t = useWords();
  const registry = use(RegistryContext);
  const copyText = useCopyText({
    copied: t("compat.copied"),
    notCopied: t("compat.notCopied"),
  });
  const copy = () => {
    const findings: Partial<Record<Feature, Finding>> = {};
    for (const feature of Features) {
      const result = registry.get(findingAtom(feature));
      if (isSuccess(result)) findings[feature] = result.value;
    }
    copyText(reportOf(navigator.userAgent, findings));
  };
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
      <Button
        icon={<Copy className="h-4 w-4" />}
        label={t("compat.report")}
        onClick={copy}
        size="sm"
        variant="secondary"
      />
      <p className="studio-setting__hint m-0 flex-1 basis-64">
        {t("compat.reportWhy")}
      </p>
    </div>
  );
}
