import type { SearchEntry } from "../../lib/workspace/search-entry";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { Bug, Keyboard, Plus, Store } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { useOwnModules } from "../plugins/useModules";
import { useWhereabouts } from "../pointing/useWhereabouts";
import { useTroubleshoot } from "../workspace/useTroubleshoot";

/** What is in front of a project, and what there is to add to Fade. */
function useStartPages(): readonly SearchEntry[] {
  const t = useWords();
  const { workspace } = useSearch({ from: "/project/{-$project}" });
  const navigate = useNavigate();
  const where = useWhereabouts();
  return [
    {
      ...{ id: "new-project", group: "Fade", label: t("project.new") },
      ...{ icon: Plus, where: where.page("/") },
      run: () => void navigate({ to: "/", search: { new: true } }),
    },
    {
      ...{ id: "marketplace", group: "Fade", label: t("plugins.look") },
      ...{ icon: Store, where: where.page("/modules") },
      run: () =>
        void navigate({
          to: "/modules",
          search: { workspace, tags: ["new"] },
        }),
    },
  ];
}

/** What there is to set, and to read when something is not as expected. */
function useSettingsPages(): readonly SearchEntry[] {
  const t = useWords();
  const { workspace } = useSearch({ from: "/project/{-$project}" });
  const navigate = useNavigate();
  const troubleshoot = useTroubleshoot();
  const where = useWhereabouts();
  return [
    {
      ...{ id: "troubleshooting", group: "Fade", label: t("trouble") },
      ...{ icon: Bug, where: where.panel("troubleshooting") },
      run: troubleshoot,
    },
    {
      ...{ id: "shortcuts", group: "Fade", label: t("shortcuts") },
      ...{ icon: Keyboard, where: where.page("/settings") },
      run: () =>
        void navigate({
          to: "/settings",
          search: { workspace, section: "shortcuts" },
        }),
    },
  ];
}

/** What each module is for, which a search finds by its name. */
function useModulePages(): readonly SearchEntry[] {
  const t = useWords();
  const { workspace } = useSearch({ from: "/project/{-$project}" });
  const navigate = useNavigate();
  const where = useWhereabouts();
  return useOwnModules().map(({ module, name, icon }) => ({
    ...{ id: `module:${module.id}`, group: t("plugins"), label: name, icon },
    isSearchedOnly: true,
    where: where.page("/modules"),
    run: () =>
      void navigate({
        ...{ to: "/modules/$module", params: { module: module.id } },
        search: { workspace },
      }),
  }));
}

/** The other pages of Fade, and what is on them. */
export function usePageEntries(): readonly SearchEntry[] {
  return [...useStartPages(), ...useSettingsPages(), ...useModulePages()];
}
