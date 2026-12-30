import {
  PageShell,
  StudioContentLoading,
  StudioPageHeader,
} from "@shikanime-studio/design";
import { Suspense } from "react";
import { useWords } from "../../i18n/messages";
import { FindableCard } from "../people/FindableCard";
import { EmailCard } from "./EmailCard";
import { HandleCard } from "./HandleCard";
import { NameCard } from "./NameCard";
import { PictureCard } from "./PictureCard";

/** What the studio's apps say of someone, and what others may find. */
export function ProfilePage() {
  const t = useWords();
  return (
    <PageShell>
      <StudioPageHeader lede={t("profile.lead")} title={t("details")} />
      <div className="flex max-w-3xl flex-col gap-6">
        <Suspense fallback={<StudioContentLoading />}>
          <PictureCard />
          <NameCard />
          <HandleCard />
          <EmailCard />
          <FindableCard />
        </Suspense>
      </div>
    </PageShell>
  );
}
