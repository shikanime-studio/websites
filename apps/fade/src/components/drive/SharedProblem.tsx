import type { MessageKey } from "../../i18n/messages";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Link } from "@astryxdesign/core/Link";
import { Cause, Predicate } from "effect";
import { useWords } from "../../i18n/messages";
import { sharedPage } from "../../lib/drive/shared-atoms";

/** What went wrong, what to tell someone, and whether Transfert can help. */
const Problems = [
  ["NotConnected", "shared.notAllowed", true],
  ["Denied", "shared.signedOut", true],
  ["NotShared", "shared.notIn", true],
  ["NothingPicked", "shared.empty", true],
  ["Unavailable", "shared.silent", false],
] as const satisfies ReadonlyArray<readonly [string, MessageKey, boolean]>;

/** Why shared projects do not show, and the way out. */
export function SharedProblem({
  cause,
  onAgain,
}: {
  readonly cause: Cause.Cause<unknown>;
  readonly onAgain: () => void;
}) {
  const t = useWords();
  const error = Cause.squash(cause);
  const [, words, isThere] =
    Problems.find(([tag]) => Predicate.isTagged(error, tag)) ??
    (["", "shared.failed", false] as const);
  return (
    <Banner
      status="warning"
      title={t(words)}
      description={
        isThere && (
          <Link href={sharedPage(window.location.href)} isExternalLink>
            {t("shared.goTo")}
          </Link>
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
