import { Link } from "@tanstack/react-router";
import { useWords } from "../../i18n/messages";
import { useModuleWords } from "../../i18n/module-words";
import { GuidePart } from "../../lib/guide/guide-pages";
import { findPlugin } from "../../lib/plugins/plugins";
import { joinedWith } from "../../lib/workspace/joined-tools";

/** The way to the modules that are one tool with this one, with one (?). */
export function SameTool({ module }: { module: string }) {
  const t = useWords();
  const words = useModuleWords();
  const others = (joinedWith(module)?.parts ?? []).flatMap((id) => {
    const plugin = id === module ? undefined : findPlugin(id);
    return plugin ? [{ id, label: words.label(plugin) }] : [];
  });
  if (others.length === 0) return null;
  const title = t("moduleGuide.sameTool");
  return (
    <nav aria-label={title} className="flex flex-wrap items-center gap-x-4">
      <span aria-hidden className="text-secondary">
        {title}
      </span>
      {others.map(({ id, label }) => (
        <Link
          key={id}
          className="flex min-h-11 items-center underline underline-offset-4 sm:min-h-8"
          hash={GuidePart}
          params={{ module: id }}
          search
          to="/modules/$module"
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
