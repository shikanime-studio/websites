import { Button } from "@astryxdesign/core/Button";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useDoors } from "../../auth/use-session";

/** In place of the list, until it is read or when it can't be. */
export function NewsMissing({ isFailed }: { isFailed: boolean }) {
  const words = useStudioWords();
  const { signIn } = useDoors();
  return (
    <div className="studio-news__empty">
      {isFailed ? (
        <>
          <p>{words.newsFailed}</p>
          <Button
            clickAction={() => signIn()}
            label={words.signIn}
            size="sm"
            variant="secondary"
          />
        </>
      ) : (
        <Skeleton height={48} />
      )}
    </div>
  );
}
