import { useToast } from "@astryxdesign/core/Toast";
import { StudioFrame } from "@shikanime-studio/design";
import { useHotkey } from "@tanstack/react-hotkeys";
import { useNavigate } from "@tanstack/react-router";
import { useDesks } from "../../hooks/desks/useDesks";
import { useWords } from "../../i18n/messages";
import { isOverNothing } from "../../lib/shortcuts/among-photos";
import { Navbar } from "../navigation/Navbar";
import { TabBar } from "../navigation/TabBar";
import { DeskCard } from "./DeskCard";
import { DesksButton } from "./DesksButton";
import { NewDesk } from "./NewDesk";

/** All workspaces as they look, and an empty one. */
export function DesksPage() {
  const t = useWords();
  const navigate = useNavigate();
  const { current, go, isWaiting } = useDesks();
  const goBack = () => (current ? go(current) : void navigate({ to: "/" }));
  useHotkey("Escape", goBack, { enabled: isOverNothing, ignoreInputs: true });
  return (
    <StudioFrame
      header={<Navbar actions={<DesksButton onPress={goBack} />} />}
      tabs={<TabBar />}
    >
      <div className="mx-auto w-full max-w-6xl px-6 py-10">
        <h1 className="sr-only">{t("workspaces")}</h1>
        {!isWaiting && <Cards />}
      </div>
    </StudioFrame>
  );
}

function Cards() {
  const t = useWords();
  const { all, current, go, close, moveOut, rename } = useDesks();
  const toast = useToast();
  return (
    <ul
      aria-label={t("workspaces")}
      className="m-0 grid list-none grid-cols-[repeat(auto-fit,minmax(min(100%,24rem),1fr))] gap-x-12 gap-y-10 p-0"
    >
      {all.map((named) => (
        <DeskCard
          key={named.desk.id}
          {...named}
          isCurrent={named.desk.id === current?.id}
          onChoose={() => go(named.desk)}
          onClose={() => close(named.desk)}
          onMoveOut={() => {
            if (!moveOut(named.desk)) {
              toast({ body: t("desk.blocked"), type: "error" });
            }
          }}
          onRename={(to) => rename(named.desk, to)}
        />
      ))}
      <NewDesk />
    </ul>
  );
}
