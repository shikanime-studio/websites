import { StudioPath } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";

/** Every page below the list of sorties leads back to it. */
export function SortiePath({ current }: { current?: string }) {
  const words = useStudioWords();
  return (
    <StudioPath
      current={current}
      levels={[{ href: "/", label: words.home }]}
    />
  );
}
