import { createFileRoute } from "@tanstack/react-router";
import { AllowWindow } from "../components/navigation/AllowWindow";
import { sendingPermission } from "../lib/studio/studio";

export const Route = createFileRoute("/transfert")({
  component: () => <AllowWindow permission={sendingPermission} />,
});
