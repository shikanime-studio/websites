import {
  PageShell,
  StudioContentLoading,
  StudioPageHeader,
} from "@shikanime-studio/design";
import { Part } from "@shikanime-studio/foundation/loading/part";
import { useWords } from "../../i18n/messages";
import { findableAtom } from "../../lib/atoms";
import { session as studio } from "../../lib/auth-client";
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
      <StudioPageHeader title={t("details")} />
      <div className="flex max-w-3xl flex-col gap-6">
        <Part
          reads={[studio.sessionAtom, findableAtom]}
          waiting={<StudioContentLoading />}
        >
          <PictureCard />
          <NameCard />
          <HandleCard />
          <EmailCard />
          <FindableCard />
        </Part>
      </div>
    </PageShell>
  );
}
