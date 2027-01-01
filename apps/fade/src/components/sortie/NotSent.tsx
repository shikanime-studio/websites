import type { Common } from "@shikanime-studio/foundation/failure";
import type { SortieFailure } from "../../lib/sorties/failures";
import { Button } from "@astryxdesign/core/Button";
import { Text } from "@astryxdesign/core/Text";
import { useAtom } from "@effect/atom-react";
import { Cause, Option } from "effect";
import { useSortieFailure } from "../../hooks/sortie/useSortieFailure";
import { useWords } from "../../i18n/messages";
import { sortiesSending } from "../../lib/sorties/sorties";

/** Why the photos did not go, and the way to put it right. */
export function NotSent({
  cause,
  onAllowed,
}: {
  cause: Cause.Cause<SortieFailure | Common>;
  /** They are back from letting Sorties send. */
  onAllowed: () => void;
}) {
  const t = useWords();
  const why = useSortieFailure();
  const error = Option.getOrNull(Cause.findErrorOption(cause));
  const [allowing, allow] = useAtom(sortiesSending.openAtom, {
    mode: "promiseExit",
  });
  return (
    <div className="flex flex-col items-start gap-3">
      <Text role="alert">{why(cause)}</Text>
      {error?._tag === "NotConnected" && (
        <Button
          isLoading={allowing.waiting}
          label={t("sortie.allowTransfert")}
          onClick={async () => {
            await allow();
            onAllowed();
          }}
          size="sm"
          variant="secondary"
        />
      )}
    </div>
  );
}
