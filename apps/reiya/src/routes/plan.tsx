import { planningPermission } from "@shikanime-studio/foundation/planning";
import { createFileRoute } from "@tanstack/react-router";
import { AllowWindow } from "../components/navigation/AllowWindow";

export const Route = createFileRoute("/plan")({
  component: () => <AllowWindow permission={planningPermission} />,
});
