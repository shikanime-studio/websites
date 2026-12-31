import { createFileRoute } from "@tanstack/react-router";
import { AllowSorties } from "../components/sortie/AllowSorties";

export const Route = createFileRoute("/sorties")({ component: AllowSorties });
