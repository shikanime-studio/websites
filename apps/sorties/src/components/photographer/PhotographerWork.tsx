import type { ReactNode } from "react";
import type { PublicProfile } from "../../lib/types";
import { Card } from "@astryxdesign/core/Card";
import { useWords } from "../../i18n/messages";
import { PastRow } from "./PastRow";
import { PlanRow } from "./PlanRow";

/** The shoots that are planned, then those that are done. */
export function PhotographerWork({
  plans,
  past,
}: Pick<PublicProfile, "plans" | "past">) {
  const t = useWords();
  return (
    <>
      {plans.length > 0 ? (
        <WorkSection title={t("public.upcoming")}>
          {plans.map((plan) => (
            <PlanRow key={plan.id} plan={plan} />
          ))}
        </WorkSection>
      ) : null}
      {past.length > 0 ? (
        <WorkSection title={t("public.recent")}>
          {past.map((item) => (
            <PastRow item={item} key={item.id} />
          ))}
        </WorkSection>
      ) : null}
    </>
  );
}

function WorkSection({
  children,
  title,
}: {
  children: ReactNode;
  title: string;
}) {
  return (
    <section className="mt-10">
      <p className="studio-label mb-3">{title}</p>
      <Card padding={0}>
        <div className="overflow-hidden divide-y divide-[var(--color-border)]">
          {children}
        </div>
      </Card>
    </section>
  );
}
