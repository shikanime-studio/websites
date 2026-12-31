import { StudioAvatar } from "@shikanime-studio/design";
import { AppWindow } from "lucide-react";
import { useWords } from "../../i18n/messages";

interface ConsentPartiesProps {
  user: { name: string; email: string; image?: string | null | undefined };
}

/** The person and the app, side by side. */
export function ConsentParties({ user }: ConsentPartiesProps) {
  const t = useWords();
  return (
    <div className="flex items-center gap-3">
      <StudioAvatar
        name={user.name || user.email || t("yourAccount")}
        src={user.image}
        size="lg"
      />
      <span className="text-secondary/40" aria-hidden>
        ·
      </span>
      <span className="border-border bg-surface text-secondary flex size-12 items-center justify-center border">
        <AppWindow size={20} aria-hidden />
      </span>
    </div>
  );
}
