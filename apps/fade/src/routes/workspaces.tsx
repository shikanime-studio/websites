import { createFileRoute } from "@tanstack/react-router";
import { DesksPage } from "../components/desks/DesksPage";

export const Route = createFileRoute("/workspaces")({ component: DesksPage });
