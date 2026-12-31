import type { MessageKey } from "../../i18n/messages";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { StudioLeavingLink } from "@shikanime-studio/design";
import { transferUrl } from "@shikanime-studio/transfert-sdk/transfer";
import { Cause, Predicate } from "effect";
import { useWords } from "../../i18n/messages";
import { TRANSFERT_SITE } from "../../lib/config";

/** What went wrong, what to tell someone, and whether Transfert can help. */
const Problems = [
  ["LinkGone", "link.gone", false],
  ["LinkLocked", "link.locked", true],
  ["LinkPrivate", "link.private", true],
  ["NothingPicked", "link.empty", true],
  ["Unavailable", "link.silent", false],
  ["RpcClientError", "link.silent", false],
  ["Full", "failed.full", true],
] as const satisfies ReadonlyArray<readonly [string, MessageKey, boolean]>;

/** Why the photos of a link are not here, and the way out. */
export function LinkProblem({
  cause,
  link,
  onAgain,
}: {
  readonly cause: Cause.Cause<unknown>;
  readonly link: string;
  readonly onAgain: () => void;
}) {
  const t = useWords();
  const error = Cause.squash(cause);
  const [, words, isThere] =
    Problems.find(([tag]) => Predicate.isTagged(error, tag)) ??
    (["", "link.failed", false] as const);
  return (
    <Banner
      status="warning"
      title={t(words)}
      description={
        isThere && (
          <span className="inline-flex min-h-11 items-center">
            <StudioLeavingLink
              className="inline-flex min-h-11 items-center underline"
              href={transferUrl(TRANSFERT_SITE, link)}
              target="_blank"
            >
              {t("link.open")}
            </StudioLeavingLink>
          </span>
        )
      }
      endContent={
        <Button
          label={t("fade.tryAgain")}
          onClick={onAgain}
          size="sm"
          variant="secondary"
        />
      }
    />
  );
}
