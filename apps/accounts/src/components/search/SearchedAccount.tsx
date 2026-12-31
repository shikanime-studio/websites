import type { SearchedProps } from "@shikanime-studio/foundation/search";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { page } from "@shikanime-studio/foundation/pointing";
import { useNavigate } from "@tanstack/react-router";
import {
  AtSign,
  ChartNoAxesColumn,
  Mail,
  MonitorSmartphone,
  SquareArrowOutUpRight,
  UserRound,
} from "lucide-react";
import { useWords } from "../../i18n/messages";

/** What the search finds in Accounts: each part of one's account. */
export function SearchedAccount({ children }: SearchedProps) {
  const t = useWords();
  const navigate = useNavigate();
  const user = useStudioUser();
  if (!user) return children([]);
  const profile = {
    detail: t("nav.profile"),
    to: "/settings/profile",
  } as const;
  const security = {
    ...{ detail: t("nav.security"), to: "/settings/security" },
  } as const;
  const parts = [
    { label: t("overview.name"), Icon: UserRound, ...profile },
    { label: t("overview.contact"), Icon: Mail, ...profile },
    { label: t("profile.handle"), Icon: AtSign, ...profile },
    { label: t("security.devices"), Icon: MonitorSmartphone, ...security },
    { label: t("apps"), Icon: SquareArrowOutUpRight, ...security },
    {
      ...{ label: t("overview.usage"), Icon: ChartNoAxesColumn },
      ...{ detail: undefined, to: "/settings/usage" },
    },
  ] as const;
  return children(
    parts.map(({ detail, label, Icon, to }) => ({
      ...{ id: `part:${label}`, group: t("yourAccount"), label },
      ...{ detail, icon: <Icon /> },
      where: [page(to), page("/settings")],
      run: () => void navigate({ to }),
    })),
  );
}
