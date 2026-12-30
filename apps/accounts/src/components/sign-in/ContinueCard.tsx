import type { StudioUser } from "@shikanime-studio/foundation/auth/session";
import { Avatar } from "@astryxdesign/core/Avatar";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Text } from "@astryxdesign/core/Text";
import { StudioIconButton } from "@shikanime-studio/design";
import { X } from "lucide-react";
import { useWords } from "../../i18n/messages";

/** One tap for who is already signed in to Accounts, and what it gives. */
export function ContinueCard({
  app,
  user,
  onContinue,
  onClose,
}: {
  app: string;
  user: StudioUser;
  onContinue: () => Promise<void>;
  onClose: () => void;
}) {
  const t = useWords();
  const name = user.name || user.email;
  return (
    <Card padding={4} width="100%">
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <Avatar name={name} size="md" src={user.image ?? ""} />
          <div className="flex min-w-0 grow flex-col">
            <h1 className="font-semibold">{t("oneTap.title", { app })}</h1>
            <Text color="secondary" maxLines={1} size="sm">
              {user.email}
            </Text>
          </div>
          <StudioIconButton
            icon={<X size={16} />}
            label={t("oneTap.close")}
            onClick={onClose}
            size="sm"
            variant="ghost"
          />
        </div>
        <Button
          clickAction={onContinue}
          label={t("oneTap.continue", { name })}
          variant="primary"
        />
        <Text color="secondary" size="sm">
          {t("oneTap.body", { app })}
        </Text>
      </div>
    </Card>
  );
}
