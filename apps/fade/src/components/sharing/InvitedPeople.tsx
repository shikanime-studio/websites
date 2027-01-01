import type { ProjectPage } from "@shikanime-studio/fade-sdk/contract";
import { Text } from "@astryxdesign/core/Text";
import { StudioIconButton } from "@shikanime-studio/design";
import { useOnlineOnly } from "@shikanime-studio/foundation/use-online-only";
import { X } from "lucide-react";
import { useWords } from "../../i18n/messages";

interface InvitedPeopleProps {
  invited: ProjectPage["invited"];
  isDisabled: boolean;
  /** The invitation that is being taken back now. */
  changing: string | null;
  onCancel: (invitation: string) => void;
}

/** Who was invited and did not answer yet. */
export function InvitedPeople({
  changing,
  invited,
  isDisabled,
  onCancel,
}: InvitedPeopleProps) {
  const t = useWords();
  const onlineOnly = useOnlineOnly();
  return (
    <ul
      aria-label={t("sharing.invited")}
      className="border-border flex flex-col border-t"
    >
      {invited.map(({ id, email, role }) => (
        <li
          key={id}
          className="border-border flex items-center gap-3 border-t py-3 first:border-t-0"
        >
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <Text size="sm" weight="medium" maxLines={1}>
              {email}
            </Text>
            <Text size="sm" color="secondary">
              {t("sharing.invitedAs", { role: t(`sharing.${role}`) })}
            </Text>
          </div>
          <StudioIconButton
            icon={<X size={16} />}
            label={t("sharing.cancel", { email })}
            size="sm"
            variant="ghost"
            isDisabled={isDisabled}
            {...onlineOnly}
            isLoading={changing === id}
            onClick={() => onCancel(id)}
          />
        </li>
      ))}
    </ul>
  );
}
