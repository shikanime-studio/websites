import type { Common } from "@shikanime-studio/foundation/failure";
import type { SortieFailure } from "../../lib/sorties/failures";
import { Text } from "@astryxdesign/core/Text";
import { StudioLeavingButton } from "@shikanime-studio/design";
import { filesPath } from "@shikanime-studio/sorties-sdk/files";
import { Cause, Option } from "effect";
import { useSortieFailure } from "../../hooks/sortie/useSortieFailure";
import { useWords } from "../../i18n/messages";
import { SORTIES_SITE } from "../../lib/config";

/** Why the photos did not go, and where it is put right. */
export function NotSent({
  cause,
  token,
}: {
  cause: Cause.Cause<SortieFailure | Common>;
  token: string;
}) {
  const t = useWords();
  const why = useSortieFailure();
  const error = Option.getOrNull(Cause.findErrorOption(cause));
  return (
    <div className="flex flex-col items-start gap-3">
      <Text role="alert">{why(cause)}</Text>
      {error?._tag === "NotConnected" && (
        <StudioLeavingButton
          href={`${SORTIES_SITE}${filesPath(token)}`}
          label={t("sortie.open")}
          size="sm"
          target="_blank"
          variant="secondary"
        />
      )}
    </div>
  );
}
