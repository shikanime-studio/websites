import type { Commission } from "../lib/types";
import { Card } from "@astryxdesign/core/Card";
import { useLocale, useTranslator } from "@astryxdesign/core/i18n";
import { Link } from "@tanstack/react-router";
import { formatRelative, formatShootDate } from "../lib/format";
import { COMMISSION_STATUSES } from "../lib/hikari";
import { stepState } from "../lib/status";
import { ArrowUpRight, CalendarIcon, MapPin } from "./icons";
import { StatusBadge } from "./StatusBadge";
import { Viewfinder } from "./Viewfinder";

export function CommissionCard({ commission }: { commission: Commission }) {
  const t = useTranslator();
  const lang = useLocale();
  const currentIndex = COMMISSION_STATUSES.indexOf(commission.status);

  return (
    <Link
      className="group block h-full focus-visible:outline-none"
      params={{ id: String(commission.id) }}
      to="/commissions/$id"
    >
      <Card
        className="flex h-full flex-col overflow-hidden transition-colors group-hover:border-[var(--color-text-primary)] group-focus-visible:ring-2 group-focus-visible:ring-[var(--color-text-accent)]"
        padding={0}
      >
        <div className="border-border text-secondary bg-surface relative h-28 overflow-hidden border-b">
          <Viewfinder className="absolute inset-0 size-full opacity-60" />
          <span className="studio-label bg-body absolute top-3 left-3 px-1.5 py-0.5">
            #{String(commission.id).padStart(3, "0")}
          </span>
          <div className="bg-body absolute bottom-3 left-3">
            <StatusBadge status={commission.status} />
          </div>
        </div>

        <div className="flex grow flex-col p-5">
          <h3 className="studio-heading text-primary line-clamp-2 text-[18.5px] leading-[1.15]">
            {commission.title}
          </h3>
          <p className="text-secondary mt-1.5 line-clamp-1 text-[12.5px] font-medium">
            {commission.characterName || t("detail.characterTbd")}
          </p>

          <dl className="text-secondary mt-4 flex flex-col gap-1.5 text-[12px] font-medium">
            <div className="flex items-center gap-2">
              <CalendarIcon className="text-secondary" size={14} />
              <span>
                {commission.shootingDate
                  ? formatShootDate(commission.shootingDate, lang)
                  : t("home.dateTbd")}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="text-secondary" size={14} />
              <span className="line-clamp-1">
                {commission.locationName || t("detail.locationTbd")}
              </span>
            </div>
          </dl>

          <div aria-hidden="true" className="mt-5 flex items-center gap-1">
            {COMMISSION_STATUSES.map((status, index) => (
              <span
                className="studio-step flex-1"
                data-state={stepState(index, currentIndex)}
                key={status}
              />
            ))}
          </div>

          <div className="border-border text-secondary mt-4 flex items-center justify-between border-t pt-3 text-[11px] font-semibold">
            <span>
              {t("home.updated", {
                date: formatRelative(commission.updatedAt, lang),
              })}
            </span>
            <ArrowUpRight
              className="text-secondary transition-colors group-hover:text-primary"
              size={14}
            />
          </div>
        </div>
      </Card>
    </Link>
  );
}
