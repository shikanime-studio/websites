import { Skeleton } from "@astryxdesign/core/Skeleton";
import { StudioPageHeader } from "@shikanime-studio/design";
import { Suspense } from "react";
import { useWords } from "../../i18n/messages";
import { MakeShared } from "./MakeShared";
import { OpenInvitations } from "./OpenInvitations";
import { SharedFrame } from "./SharedFrame";
import { SharedProjectList } from "./SharedProjectList";

/** The projects that someone shares, and those that they are invited to. */
export function SharedPage() {
  const t = useWords();
  return (
    <SharedFrame address="/shared">
      <StudioPageHeader lede={t("sharing.lead")} title={t("sharing.title")} />
      <div className="flex max-w-3xl flex-col gap-6">
        <Suspense fallback={<Skeleton height={160} />}>
          <OpenInvitations />
          <SharedProjectList />
        </Suspense>
        <MakeShared />
      </div>
    </SharedFrame>
  );
}
