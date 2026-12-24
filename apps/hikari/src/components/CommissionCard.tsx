import type { Commission } from "../lib/types";
import { Card } from "@astryxdesign/core/Card";
import { useLocale, useTranslator } from "@astryxdesign/core/i18n";
import { Link } from "@tanstack/react-router";
import { formatRelative, formatShootDate } from "../lib/format";
import { COMMISSION_STATUSES } from "../lib/hikari";
import { thumbColor } from "../lib/thumb";
import { ArrowUpRight, CalendarIcon, Camera, MapPin } from "./icons";
import { StatusBadge } from "./StatusBadge";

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
        className="flex h-full flex-col overflow-hidden transition-transform duration-300 group-hover:-translate-y-0.5 group-focus-visible:ring-2 group-focus-visible:ring-[var(--color-text-accent)]"
        padding={0}
      >
        <div
          className="hk-thumb h-28"
          style={{ background: thumbColor(commission.id) }}
        >
          <div className="absolute inset-x-0 top-0 z-10 flex items-start justify-between p-3">
            <span className="hk-sticker">
              #{String(commission.id).padStart(3, "0")}
            </span>
            <span
              aria-hidden="true"
              className="hk-avatar"
              style={{ width: 26, height: 26 }}
            >
              <Camera size={12} />
            </span>
          </div>
          <div className="absolute bottom-2.5 left-3 z-10 bg-[var(--color-background-surface)] p-[3px]">
            <StatusBadge status={commission.status} />
          </div>
        </div>

        <div className="flex grow flex-col p-5">
          <h3 className="hk-display text-primary line-clamp-2 text-[18.5px] leading-[1.15]">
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
                className="h-1.5 flex-1 transition-colors"
                key={status}
                style={{
                  background:
                    index === currentIndex
                      ? "var(--studio-sun)"
                      : index < currentIndex
                        ? "var(--color-accent)"
                        : "var(--color-border)",
                }}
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
