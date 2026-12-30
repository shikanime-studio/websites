import type { LucideIcon } from "lucide-react";

/** One thing to do, for a button or a line of a menu. */
export interface MenuAction {
  readonly label: string;
  readonly icon: LucideIcon;
  readonly isDisabled?: boolean | undefined;
  readonly run: () => void;
}

/** The lines of a menu, as Astryx takes them. */
export const menuOf = (actions: readonly MenuAction[]) =>
  actions.map(({ label, icon: Icon, isDisabled = false, run }) => ({
    ...{ id: label, label, isDisabled, onClick: run },
    icon: <Icon className="h-4 w-4" />,
  }));
