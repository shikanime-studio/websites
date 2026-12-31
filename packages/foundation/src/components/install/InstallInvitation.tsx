import type { InstallWay } from "../../install/way";
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { StudioIconButton, StudioMark } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { installSteps } from "../../install/steps";
import { useAskToInstall, useInvitation } from "../../install/use-install";
import { useIsAlive } from "../../install/use-is-alive";

/**
 * Invites who came back to put the app on their device. It lies over the page,
 * so nothing moves, and one answer is enough for good.
 */
export function InstallInvitation({ app }: { app: string }) {
  return useIsAlive() ? <Invitation app={app} /> : null;
}

function Invitation({ app }: { app: string }) {
  const { way, isInvited, decline } = useInvitation();
  if (!isInvited || way._tag === "Installed" || way._tag === "Untold")
    return null;
  return <Card app={app} onDecline={decline} way={way} />;
}

function Card({
  app,
  way,
  onDecline,
}: {
  app: string;
  way: Extract<InstallWay, { _tag: "Offered" | "ByHand" }>;
  onDecline: () => void;
}) {
  const words = useStudioWords();
  const askToInstall = useAskToInstall();
  const title = words.install.replace("{app}", () => app);
  return (
    <aside aria-label={title} className="studio-install">
      <StudioMark app={app} size={32} />
      <div className="studio-install__words">
        <Text display="block" weight="semibold">
          {title}
        </Text>
        {way._tag === "ByHand" && (
          <Text color="secondary" display="block" size="sm">
            {words[installSteps[way.menu]]}
          </Text>
        )}
      </div>
      {way._tag === "Offered" && (
        <Button
          label={words.installNow}
          onClick={() => void askToInstall(way.offer)}
          size="sm"
          variant="primary"
        />
      )}
      <StudioIconButton
        icon={<Icon icon="close" />}
        label={words.installNo}
        onClick={onDecline}
        size="sm"
        variant="ghost"
      />
    </aside>
  );
}
