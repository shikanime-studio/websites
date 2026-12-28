import { useAtomValue } from "@effect/atom-react";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { createFileRoute } from "@tanstack/react-router";
import { getOrElse } from "effect/reactivity/AsyncResult";
import { useMemo } from "react";
import { DrivePage } from "../../components/drive/DrivePage";
import { useWords, wordIn } from "../../i18n/messages";
import { projectsAtom } from "../../lib/drive/drive-atoms";
import { projectPlace } from "../../lib/drive/drive-place";

/** The folder of a project. The address is its id, then every folder in it. */
export const Route = createFileRoute("/projects/$")({
  // It shows private files only, which are asked for by the page itself.
  validateSearch: (search: { open?: unknown }): { open?: string } =>
    search.open === undefined ? {} : { open: String(search.open) },
  ssr: false,
  head: () => ({
    meta: [
      { title: `${wordIn(currentLanguage(), "projects.one")} | Transfert` },
    ],
  }),
  component: ProjectRoute,
});

function ProjectRoute() {
  const t = useWords();
  const address = Route.useParams()._splat ?? "";
  const [project = "", ...path] = address.split("/");
  const folders = getOrElse(useAtomValue(projectsAtom), () => []);
  const known = folders.find(({ id }) => id === project);
  const name = known?.name ?? t("projects.one");
  // Until it is known, as for who can only look.
  const canAdd = known?.canAdd ?? false;
  const place = useMemo(
    () => projectPlace(project, { title: name, canAdd }),
    [project, name, canAdd],
  );
  return <DrivePage path={path.join("/")} place={place} />;
}
