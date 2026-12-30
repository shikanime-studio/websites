import type { Common } from "@shikanime-studio/foundation/failure";
import type { Cause } from "effect";
import type { Failure } from "../../lib/failures";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import {
  SignInButton,
  useStudioUser,
} from "@shikanime-studio/foundation/auth/client";
import { useFailure } from "@shikanime-studio/foundation/use-failure";
import { Cause as Causes, Option } from "effect";
import { useWords } from "../../i18n/messages";
import { wordsFor } from "../../lib/failures";
import { StorageAddress } from "../../lib/storage/storage-address";

/** Says why a page has nothing to show, with the way on. */
export function CannotOpen({
  cause,
  address,
}: {
  cause: Cause.Cause<Failure | Common>;
  /** Where to come back to after signing in. */
  address: string;
}) {
  const t = useWords();
  const failure = useFailure();
  const isSignedIn = Boolean(useStudioUser());
  const error = Option.getOrNull(Causes.findErrorOption(cause));
  if (error?._tag !== "Denied") {
    return (
      <EmptyState
        actions={<Button href="/" label={t("files.top")} />}
        description={failure(cause, wordsFor(t))}
        headingLevel={1}
        title={t("files.closedTitle")}
      />
    );
  }
  return isSignedIn ? (
    <EmptyState
      actions={<Button href={StorageAddress} label={t("files.noRoomKey")} />}
      description={t("files.noRoomBody")}
      headingLevel={1}
      title={t("files.noRoomTitle")}
    />
  ) : (
    <EmptyState
      actions={<SignInButton callbackURL={address} size="md" />}
      description={t("files.signInBody")}
      headingLevel={1}
      title={t("files.signInTitle")}
    />
  );
}
