import type { Finding } from "../../lib/compatibility/checks";
import type { Feature } from "../../lib/compatibility/features";
import { Button } from "@astryxdesign/core/Button";
import { useToast } from "@astryxdesign/core/Toast";
import { RegistryContext } from "@effect/atom-react";
import {
  PageShell,
  StudioFrame,
  StudioHeader,
  StudioPageHeader,
} from "@shikanime-studio/design";
import { RouterLink } from "@shikanime-studio/design/router";
import { StudioSettingsGroup } from "@shikanime-studio/design/settings";
import { isSuccess } from "effect/reactivity/AsyncResult";
import { Copy } from "lucide-react";
import { use } from "react";
import { usePlaceLinks } from "../../hooks/workspace/usePlaceLinks";
import { useWords } from "../../i18n/messages";
import { findingAtom } from "../../lib/compatibility/compatibility-atoms";
import { Features } from "../../lib/compatibility/features";
import { reportOf } from "../../lib/compatibility/report";
import { AccountMenu } from "../navigation/AccountMenu";
import { BackToPhotos } from "../navigation/BackToPhotos";
import { BrowserTable } from "./BrowserTable";
import { FeatureList } from "./FeatureList";

/** What Fade can do in this browser, and which other browser can do more. */
export function CompatibilityPage() {
  const t = useWords();
  const links = usePlaceLinks();
  return (
    <StudioFrame
      header={
        <StudioHeader
          actions={<BackToPhotos />}
          brand={{ name: "Fade", href: "/projects", active: false }}
          links={links}
          renderLink={(props) => <RouterLink {...props} />}
          settings="/settings"
          user={<AccountMenu />}
        />
      }
    >
      <PageShell>
        <StudioPageHeader title={t("compat")} />
        <div className="studio-settings">
          <StudioSettingsGroup title={t("compat.here")} hint={t("compat.why")}>
            <FeatureList />
            <CopyReport />
          </StudioSettingsGroup>
          <StudioSettingsGroup
            title={t("compat.others")}
            hint={t("compat.othersWhy")}
          >
            <BrowserTable />
            <p className="studio-setting__hint mt-4">
              {t("compat.othersSome")}
            </p>
          </StudioSettingsGroup>
        </div>
      </PageShell>
    </StudioFrame>
  );
}

function CopyReport() {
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
    <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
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
