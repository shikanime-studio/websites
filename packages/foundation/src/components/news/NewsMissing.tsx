import { Button } from "@astryxdesign/core/Button";
import {
  StudioBlockLoading,
  StudioTogether,
  wayIn,
} from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useWayIn } from "../../auth/use-session";

const reasons = {
  failed: "newsFailed",
  signedOut: "newsSignedOut",
} as const;

/** In place of the list, until it is read or when it can't be. */
export function NewsMissing({
  signInPage,
  state,
}: {
  signInPage: string | null | undefined;
  state: "reading" | keyof typeof reasons;
}) {
  const words = useStudioWords();
  const signIn = useWayIn(signInPage);
  return (
    <div className="studio-news__empty">
      <StudioTogether
        isRead={state !== "reading"}
        waiting={<StudioBlockLoading height={48} />}
      >
        {state !== "reading" && (
          <>
            <p>{words[reasons[state]]}</p>
            <Button
              {...wayIn(signIn)}
              label={words.signIn}
              size="sm"
              variant="secondary"
            />
          </>
        )}
      </StudioTogether>
    </div>
  );
}
