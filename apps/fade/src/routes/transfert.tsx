import { createFileRoute } from "@tanstack/react-router";
import { AllowTransfert } from "../components/transfert/AllowTransfert";

export const Route = createFileRoute("/transfert")({
  component: AllowTransfert,
});
