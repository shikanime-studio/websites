import type { ReactNode } from "react";
import { ClickableCard } from "@astryxdesign/core/ClickableCard";
import { Text } from "@astryxdesign/core/Text";
import { useToast } from "@astryxdesign/core/Toast";
import { useNavigate } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useDesks } from "../../hooks/desks/useDesks";
import { useStarts } from "../../hooks/desks/useStarts";
import { useWords } from "../../i18n/messages";
import { DeskCard } from "./DeskCard";
import { DeskPicture } from "./DeskPicture";

interface DesksProps {
  /** Once one is taken, or the page is left. */
  onChoose: () => void;
}

/** What is open, and under it the ways to open the same photos once more. */
export function Desks({ onChoose }: DesksProps) {
  const t = useWords();
  const { all, current, go, close, moveOut, rename } = useDesks();
  const toast = useToast();
  return (
    <div className="flex flex-col gap-4">
      <Cards label={t("workspaces")}>
        {all.map(({ desk, name }) => (
          <DeskCard
            key={desk.id}
            {...{ desk, name }}
            isCurrent={desk.id === current?.id}
            onChoose={() => {
              onChoose();
              if (desk.id !== current?.id) go(desk);
            }}
            onClose={() => close(desk)}
            onMoveOut={() => {
              if (moveOut(desk)) onChoose();
              else toast({ body: t("desk.blocked"), type: "error" });
            }}
            onRename={(to) => rename(desk, to)}
          />
        ))}
        <li>
          <EmptyDesk onChoose={onChoose} />
        </li>
      </Cards>
      {current && <Starts onChoose={onChoose} />}
    </div>
  );
}

/** The one that waits for a project. */
function EmptyDesk({ onChoose }: DesksProps) {
  const t = useWords();
  const navigate = useNavigate();
  return (
    <ClickableCard
      label={t("desk.empty")}
      padding={2}
      onClick={() => {
        onChoose();
        void navigate({ to: "/" });
      }}
    >
      <div className="flex flex-col gap-1">
        <span className="border-border text-secondary flex aspect-8/5 items-center justify-center border border-dashed">
          <Plus aria-hidden />
        </span>
        <CardName name={t("desk.empty")} />
      </div>
    </ClickableCard>
  );
}

/** Another one with the same photos, and the tiles for some kind of work. */
function Starts({ onChoose }: DesksProps) {
  const t = useWords();
  const starts = useStarts();
  return (
    <>
      <Text type="label">{t("desk.again")}</Text>
      <Cards label={t("desk.again")}>
        {starts.map(({ id, name, grid, run }) => (
          <li key={id}>
            <ClickableCard
              label={name}
              padding={2}
              onClick={() => {
                onChoose();
                run();
              }}
            >
              <div className="flex flex-col gap-1">
                <DeskPicture grid={grid} />
                <CardName name={name} />
              </div>
            </ClickableCard>
          </li>
        ))}
      </Cards>
    </>
  );
}

function CardName({ name }: { name: string }) {
  return (
    <span className="truncate" title={name}>
      <Text type="label">{name}</Text>
    </span>
  );
}

function Cards({ label, children }: { label: string; children: ReactNode }) {
  return (
    <ul
      aria-label={label}
      className="m-0 grid list-none grid-cols-[repeat(auto-fill,minmax(min(100%,10rem),1fr))] gap-3 p-0"
    >
      {children}
    </ul>
  );
}
