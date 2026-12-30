import { createFileRoute } from "@tanstack/react-router";
import { SharedPage } from "../../components/sharing/SharedPage";

export const Route = createFileRoute("/shared/")({ component: SharedPage });
