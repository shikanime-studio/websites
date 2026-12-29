import type { Finding } from "../../lib/compatibility/checks";
import type { Feature } from "../../lib/compatibility/features";
import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { RegistryContext } from "@effect/atom-react";
import { isSuccess } from "effect/reactivity/AsyncResult";
import { Copy } from "lucide-react";
import { use } from "react";
import { useWords } from "../../i18n/messages";
import { findingAtom } from "../../lib/compatibility/compatibility-atoms";
import { Features } from "../../lib/compatibility/features";
import { reportOf } from "../../lib/compatibility/report";

/** What was found here, to paste where one asks for help. */
export function CopyReport() {
  const t = useWords();
  const registry = use(RegistryContext);
  const toast = useToast();
  const copy = async () => {
    const findings: Partial<Record<Feature, Finding>> = {};
    for (const feature of Features) {
      const result = registry.get(findingAtom(feature));
      if (isSuccess(result)) findings[feature] = result.value;
    }
    try {
      await navigator.clipboard.writeText(
        reportOf(navigator.userAgent, findings),
      );
      toast({ body: t("compat.copied") });
    } catch {
      toast({ body: t("compat.notCopied"), type: "error" });
    }
  };
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
      <Button
        icon={<Copy className="h-4 w-4" />}
        label={t("compat.report")}
        onClick={() => void copy()}
        size="sm"
        variant="secondary"
      />
      <p className="studio-setting__hint m-0 flex-1 basis-64">
        {t("compat.reportWhy")}
      </p>
    </div>
  );
}
