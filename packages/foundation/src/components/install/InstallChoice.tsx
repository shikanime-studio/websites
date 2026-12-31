import { useAtomValue } from "@effect/atom-react";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { installWayAtom } from "../../install/install-atoms";
import { installSteps } from "../../install/steps";
import { useAskToInstall } from "../../install/use-install";
import { useIsAlive } from "../../install/use-is-alive";

/**
 * Installs the app from what the settings key opens, at any time. In the app
 * that is installed there is nothing left to do, and it is gone.
 */
export function InstallChoice({ app }: { app: string }) {
  return useIsAlive() ? <Choice app={app} /> : null;
}

function Choice({ app }: { app: string }) {
  const words = useStudioWords();
  const way = useAtomValue(installWayAtom);
  const askToInstall = useAskToInstall();
  const title = words.install.replace("{app}", () => app);
  if (way._tag === "Installed") return null;
  if (way._tag === "Offered")
    return (
      <button
        className="studio-choice studio-choice--key"
        onClick={() => void askToInstall(way.offer)}
        type="button"
      >
        {title}
      </button>
    );
  const steps =
    way._tag === "ByHand" ? installSteps[way.menu] : "installUntold";
  return (
    <div className="studio-choice--told">
      <p>{title}</p>
      <p>{words[steps]}</p>
    </div>
  );
}
