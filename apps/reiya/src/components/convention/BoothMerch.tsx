import type { ConventionType } from "@shikanime-studio/reiya-sdk/contract";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { useWords } from "../../i18n/messages";
import { GalleryColumns } from "../gallery/GalleryColumns";
import { OpenableCards } from "../gallery/OpenableCards";

/** What those booths have to sell. */
export function BoothMerch({ merch }: Pick<ConventionType, "merch">) {
  const t = useWords();
  return (
    <section aria-labelledby="merch" className="flex flex-col gap-4">
      <h2 className="studio-heading text-xl" id="merch">
        {t("convention.merch")}
      </h2>
      {merch.length > 0 ? (
        <GalleryColumns>
          <OpenableCards cards={merch} />
        </GalleryColumns>
      ) : (
        <EmptyState
          description={t("convention.noMerchHint")}
          title={t("convention.noMerch")}
        />
      )}
    </section>
  );
}
