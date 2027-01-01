import { createFileRoute } from "@tanstack/react-router";
import { AllowWindow } from "../components/navigation/AllowWindow";
import { sortiesPermission } from "../lib/sorties-permission";

export const Route = createFileRoute("/sorties")({
  component: () => <AllowWindow permission={sortiesPermission} />,
});
