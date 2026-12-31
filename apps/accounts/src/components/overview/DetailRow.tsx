import type { LucideIcon } from "lucide-react";
import { Text } from "@astryxdesign/core/Text";
import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";

interface DetailRowProps {
  label: string;
  value?: string;
  to: "/settings/profile" | "/settings/security" | "/settings/usage";
  icon?: LucideIcon;
}

/** Something about the account, and the way to where it is changed. */
export function DetailRow({ label, value, to, icon: Icon }: DetailRowProps) {
  return (
    <Link
      to={to}
      className="hover:bg-surface focus-visible:ring-primary flex items-center gap-3 px-4 py-3 transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset"
    >
      {Icon ? (
        <Icon size={18} aria-hidden className="text-secondary shrink-0" />
      ) : null}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <Text size="sm" weight="semibold">
          {label}
        </Text>
        {value ? (
          <Text size="sm" color="secondary" maxLines={1}>
            {value}
          </Text>
        ) : null}
      </span>
      <ChevronRight
        size={18}
        aria-hidden
        className="text-secondary/70 shrink-0"
      />
    </Link>
  );
}
