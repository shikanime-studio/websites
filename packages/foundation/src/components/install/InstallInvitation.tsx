import type { Offer } from "../../install/offers";
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { Text } from "@astryxdesign/core/Text";
import { StudioIconButton, StudioMark } from "@shikanime-studio/design";
import { useStudioWords } from "@shikanime-studio/design/i18n";
import { useAskToInstall, useInvitation } from "../../install/use-install";
import { useIsAlive } from "../../install/use-is-alive";

/**
 * Invites who came back to put the app on their device, where one press does it.
 * It lies over the page, so nothing moves, and one answer is enough for good.
 */
export function InstallInvitation({ app }: { app: string }) {
  return useIsAlive() ? <Invitation app={app} /> : null;
}

function Invitation({ app }: { app: string }) {
  const { way, isInvited, decline } = useInvitation();
  if (!isInvited || way._tag !== "Offered") return null;
  return <Card app={app} offer={way.offer} onDecline={decline} />;
}

function Card({
  app,
  offer,
  onDecline,
}: {
  app: string;
  offer: Offer;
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
      </div>
      <Button
        label={words.installNow}
        onClick={() => void askToInstall(offer)}
        size="sm"
        variant="primary"
      />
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
