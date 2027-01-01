import { StudioFrame } from "@shikanime-studio/design";
import { currentLanguage } from "@shikanime-studio/design/i18n";
import { pageHead } from "@shikanime-studio/foundation/head";
import { createFileRoute } from "@tanstack/react-router";
import { ModuleGuide } from "../../../components/guide/ModuleGuide";
import { Navbar } from "../../../components/navigation/Navbar";
import { TabBar } from "../../../components/navigation/TabBar";
import { wordIn } from "../../../i18n/messages";

/** The guide of a module that someone else made: `/guide/modules/halation`. */
export const Route = createFileRoute("/guide/modules/$module")({
  component: Guide,
  head: () => pageHead(wordIn(currentLanguage(), "guide"), "Fade"),
});

function Guide() {
  return (
    <StudioFrame header={<Navbar />} tabs={<TabBar />}>
      <ModuleGuide id={Route.useParams().module} />
    </StudioFrame>
  );
}
