import { useAtomValue } from "@effect/atom-react";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { installWayAtom } from "../../install/install-atoms";
import { useAskToInstall } from "../../install/use-install";
import { useIsAlive } from "../../install/use-is-alive";

/**
 * Installs the app from what the settings key opens, at any time. It is only
 * there where one press does it, and not in the app that is installed.
 */
export function InstallChoice({ app }: { app: string }) {
  return useIsAlive() ? <Choice app={app} /> : null;
}

function Choice({ app }: { app: string }) {
  const words = useStudioWords();
  const way = useAtomValue(installWayAtom);
  const askToInstall = useAskToInstall();
  if (way._tag !== "Offered") return null;
  return (
    <button
      className="studio-choice studio-choice--key"
      onClick={() => void askToInstall(way.offer)}
      type="button"
    >
      {words.install.replace("{app}", () => app)}
    </button>
  );
}
