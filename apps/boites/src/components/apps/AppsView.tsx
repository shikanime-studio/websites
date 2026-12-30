import type { Apps } from "@shikanime-studio/boites-sdk/contract";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { StudioPageHeader } from "@shikanime-studio/design";
import { useWords } from "../../i18n/messages";
import { AppRow } from "./AppRow";

/** The apps that keep files here, each with the room it takes. */
export function AppsView({ apps }: { apps: Apps }) {
  const t = useWords();
  return (
    <div className="flex flex-col gap-6">
      <StudioPageHeader lede={t("apps.lead")} title={t("apps.title")} />
      {apps.length === 0 ? (
        <EmptyState
          description={t("apps.nothingBody")}
          title={t("apps.nothingTitle")}
        />
      ) : (
        <ul
          aria-label={t("apps.title")}
          className="m-0 flex list-none flex-col gap-2 p-0"
        >
          {apps.map((one) => (
            <AppRow key={one.app} {...one} />
          ))}
        </ul>
      )}
    </div>
  );
}
