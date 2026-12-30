import { Button } from "@astryxdesign/core/Button";
import { RegistryContext, useAtomMount } from "@effect/atom-react";
import { Copy } from "lucide-react";
import { use, useState } from "react";
import { useCopyText } from "../../hooks/useCopyText";
import { useWords } from "../../i18n/messages";
import {
  reportNow,
  reportPartsAtom,
} from "../../lib/troubleshooting/troubleshooting-atoms";

/** Everything as a text to send, which is shown once it is copied. */
export function TroubleReport() {
  const t = useWords();
  const copyText = useCopyText({
    copied: t("trouble.copied"),
    notCopied: t("trouble.notCopied"),
  });
  const registry = use(RegistryContext);
  const [report, setReport] = useState("");
  // The report has these, and must not wait for them.
  useAtomMount(reportPartsAtom);

  const copy = () => {
    const text = reportNow(registry);
    setReport(text);
    copyText(text);
  };
  return (
    <div className="flex flex-col items-start gap-1">
      <Button
        icon={<Copy className="h-4 w-4" />}
        label={t("trouble.report")}
        onClick={copy}
        size="sm"
        variant="secondary"
      />
      <p className="text-xs text-secondary m-0">{t("trouble.reportWhy")}</p>
      {report && (
        <textarea
          aria-label={t("trouble.reportText")}
          className="border-border bg-body mt-1 w-full resize-y border p-2 font-mono text-[10px]"
          readOnly
          rows={12}
          value={report}
        />
      )}
    </div>
  );
}
