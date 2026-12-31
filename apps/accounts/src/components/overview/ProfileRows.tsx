import { Divider } from "@astryxdesign/core/Divider";
import { Text } from "@astryxdesign/core/Text";
import { StudioAvatar } from "@shikanime-studio/design";
import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { useWords } from "../../i18n/messages";

interface ProfileRowsProps {
  name: string;
  email: string;
  image: string;
}

/** The profile as others see it, and the way to change it. */
export function ProfileRows({ name, email, image }: ProfileRowsProps) {
  const t = useWords();
  return (
    <>
      <Link
        to="/settings/profile"
        className="hover:bg-surface flex items-center gap-3 px-4 py-3.5 transition-colors"
      >
        <StudioAvatar name={name} src={image} size="md" />
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <Text size="sm" weight="semibold" maxLines={1}>
            {name}
          </Text>
          <Text size="sm" color="secondary" maxLines={1}>
            {email}
          </Text>
        </span>
        <ChevronRight
          size={18}
          aria-hidden
          className="text-secondary/70 shrink-0"
        />
      </Link>
      <Divider />
      <Link
        to="/settings/profile"
        className="text-accent block px-4 py-3 text-sm font-semibold hover:underline"
      >
        {t("overview.editProfile")}
      </Link>
    </>
  );
}
