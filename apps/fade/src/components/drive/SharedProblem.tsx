import type { MessageKey } from "../../i18n/messages";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Cause, Predicate } from "effect";
import { useWords } from "../../i18n/messages";
import { AllowFiles } from "./AllowFiles";

/** What went wrong, what to tell someone, and what helps besides trying again. */
const Problems = [
  ["NotAllowed", "shared.notAllowed", "allow"],
  ["NotSignedIn", "shared.signedOut", "projects"],
  ["Denied", "shared.noFolder", "projects"],
  ["NotShared", "shared.notIn", "projects"],
  ["NothingPicked", "shared.empty", "projects"],
  ["Unavailable", "shared.silent", null],
  ["AccountsAway", "boites.away", null],
] as const satisfies ReadonlyArray<
  readonly [string, MessageKey, "allow" | "projects" | null]
>;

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
  const [, words, help] =
    Problems.find(([tag]) => Predicate.isTagged(error, tag)) ??
    (["", "shared.failed", null] as const);
  return (
    <Banner
      status="warning"
      title={t(words)}
      endContent={
        <div className="flex flex-wrap gap-2">
          {help === "allow" ? (
            <AllowFiles onAllowed={onAgain} />
          ) : (
            <Button
              label={t("fade.tryAgain")}
              onClick={onAgain}
              size="sm"
              variant="secondary"
            />
          )}
          {help === "projects" && (
            <Button
              href="/shared"
              label={t("sharing.title")}
              size="sm"
              variant="secondary"
            />
          )}
        </div>
      }
    />
  );
}
