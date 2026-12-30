import { createFileRoute } from "@tanstack/react-router";
import { AllowBoites } from "../components/drive/AllowBoites";

export const Route = createFileRoute("/boites")({ component: AllowBoites });
