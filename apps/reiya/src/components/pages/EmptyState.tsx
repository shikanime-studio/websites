import type { ReactNode } from "react";
import { Box } from "lucide-react";
import { useWords } from "../../i18n/messages";

interface EmptyStateProps {
  title?: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
}

export function EmptyState({
  title,
  description,
  action,
  icon,
}: EmptyStateProps) {
  const t = useWords();
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <div className="bg-surface mb-4 flex h-20 w-20 items-center justify-center">
        {icon ?? <Box className="text-secondary h-10 w-10" />}
      </div>
      <h3 className="studio-heading text-lg">{title ?? t("empty.title")}</h3>
      <p className="text-secondary mt-1 max-w-sm text-sm">
        {description ?? t("empty.body")}
      </p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
