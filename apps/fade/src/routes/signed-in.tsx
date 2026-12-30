import { createFileRoute } from "@tanstack/react-router";
import { SignedIn } from "../components/ask/SignedIn";

export const Route = createFileRoute("/signed-in")({ component: SignedIn });
