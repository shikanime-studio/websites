import type { HandingApp } from "@shikanime-studio/transfert-sdk/handover";
import { answerApp } from "@shikanime-studio/foundation/handover/answer";
import { siteOf } from "@shikanime-studio/sdk/site";
import {
  handingApps,
  HandingAppSchema,
  HandoverRpcs,
} from "@shikanime-studio/transfert-sdk/handover";
import { createFileRoute } from "@tanstack/react-router";
import { Effect, Schema, Struct } from "effect";
import { useEffect, useRef } from "react";
import { keepHandover, outcomeOf } from "../lib/handover/handovers";

/** The app itself, and this one around it once a link is made. */
const parents = import.meta.env.DEV
  ? "http://localhost:*"
  : `'self' ${Struct.keys(handingApps)
      .map((app) => siteOf(app))
      .join(" ")}`;

const search = Schema.Struct({ app: HandingAppSchema });

/**
 * What another app of the studio opens out of sight, to leave files here that
 * someone wants to send, and to ask later what became of them.
 */
export const Route = createFileRoute("/handover")({
  validateSearch: Schema.toStandardSchemaV1(search),
  headers: () => ({
    "content-security-policy": `frame-ancestors ${parents}`,
  }),
  component: HandoverPage,
});

const answer = (app: HandingApp) =>
  answerApp(
    app,
    HandoverRpcs.toLayer({
      keep: (handover) => keepHandover(app, handover),
      became: ({ id }) => outcomeOf(id),
    }),
  );

function HandoverPage() {
  const { app } = Route.useSearch();
  const isAnsweringRef = useRef(false);
  useEffect(() => {
    // The first port is the one that the app takes, so there is no second.
    if (isAnsweringRef.current) return;
    isAnsweringRef.current = true;
    Effect.runFork(answer(app));
  }, [app]);
  return null;
}
