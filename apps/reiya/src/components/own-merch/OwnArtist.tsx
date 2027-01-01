import type { OwnMerchType } from "@shikanime-studio/reiya-sdk/own-merch";
import { Button } from "@astryxdesign/core/Button";
import { RouterLink } from "@shikanime-studio/design/router";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { useWords } from "../../i18n/messages";

/** Who they are, with the way to the page that others see. */
export function OwnArtist({
  artist: { id, name },
  onEdit,
}: {
  artist: NonNullable<OwnMerchType["artist"]>;
  onEdit: () => void;
}) {
  const t = useWords();
  return (
    <div className="border-border flex flex-wrap items-center gap-3 border p-4">
      <h2 className="studio-heading w-full min-w-0 text-xl sm:w-auto sm:flex-1 break-words">
        {name}
      </h2>
      <RouterLink
        className="flex min-h-10 items-center text-sm underline"
        href={`/artists/${id}`}
      >
        {t("own.seePage")}
      </RouterLink>
      <Button
        label={t("own.editArtist")}
        onClick={onEdit}
        variant="secondary"
        {...useOnlineOnly()}
      />
    </div>
  );
}
