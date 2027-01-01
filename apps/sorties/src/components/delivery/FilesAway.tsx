import type { Common } from "@shikanime-studio/foundation/failure";
import type { LinkFailure } from "../../lib/delivery/link-failure";
import type { Delivery } from "../../lib/types";
import { Button } from "@astryxdesign/core/Button";
import { useAtomRefresh } from "@effect/atom-react";
import { StudioLeavingButton } from "@shikanime-studio/design";
import { useFailure } from "@shikanime-studio/foundation/use-failure";
import { LinkLocked } from "@shikanime-studio/transfert-sdk/links";
import { Cause, Option } from "effect";
import { useWords } from "../../i18n/messages";
import { contentsAtom } from "../../lib/delivery/contents-atoms";
import { linkFailureOf } from "../../lib/delivery/link-failure";

/** Why the files are not shown, and what helps. */
export function FilesAway({
  cause,
  delivery: { transfer, url },
}: {
  cause: Cause.Cause<LinkFailure | Common>;
  delivery: Delivery;
}) {
  const t = useWords();
  const failure = useFailure();
  const again = useAtomRefresh(contentsAtom(transfer));
  const isLocked = Option.exists(
    Cause.findErrorOption(cause),
    (error) => error instanceof LinkLocked,
  );
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-sm" role="alert">
        {failure(cause, (error: LinkFailure) => t(linkFailureOf(error)))}
      </p>
      {isLocked ? (
        <StudioLeavingButton
          href={url}
          label={t("files.open")}
          size="sm"
          target="_blank"
          variant="secondary"
        />
      ) : (
        <Button
          label={t("files.again")}
          onClick={again}
          size="sm"
          variant="secondary"
        />
      )}
    </div>
  );
}
