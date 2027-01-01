import { createFileRoute } from "@tanstack/react-router";
import { AllowWindow } from "../components/navigation/AllowWindow";
import { linksPermission } from "../lib/studio/studio";

export const Route = createFileRoute("/links")({
  component: () => <AllowWindow permission={linksPermission} />,
});
