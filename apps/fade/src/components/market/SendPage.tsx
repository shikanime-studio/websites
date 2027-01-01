import type { MarketAsked } from "../../lib/address";
import type { Sendable } from "../../lib/market/sendable";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Selector } from "@astryxdesign/core/Selector";
import { useAtomValue } from "@effect/atom-react";
import {
  StudioBlockLoading,
  StudioPageHeader,
  StudioTogether,
} from "@shikanime-studio/design";
import { useStudioUser } from "@shikanime-studio/foundation/auth/client";
import { useNavigate } from "@tanstack/react-router";
import { getOrElse, isInitial } from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { ownEffectsAtom } from "../../lib/effects/own-effect-atoms";
import { sentModulesAtom } from "../../lib/market/market-atoms";
import { sendableOf } from "../../lib/market/sendable";
import { presetsAtom } from "../../lib/presets/presets";
import { ModuleFrame } from "../plugins/ModuleFrame";
import { SendForm } from "./SendForm";
import { SentModules } from "./SentModules";

/** Shares something that someone made, and says how the rest of it fared. */
export function SendPage({ asked }: { asked: MarketAsked }) {
  const t = useWords();
  const user = useStudioUser();
  return (
    <ModuleFrame
      asked={{ workspace: asked.workspace }}
      module={t("market.share")}
    >
      <StudioPageHeader title={t("market.share")} />
      <StudioTogether
        isRead={user !== undefined}
        waiting={<StudioBlockLoading height={320} />}
      >
        {user === null && <ChooseAndSend asked={asked} sent={[]} author="" />}
        {user && <WithSent asked={asked} author={user.name} />}
      </StudioTogether>
    </ModuleFrame>
  );
}

/** The form starts with what was sent last, so that is there first. */
function WithSent({ asked, author }: { asked: MarketAsked; author: string }) {
  const sent = useAtomValue(sentModulesAtom);
  return (
    <StudioTogether
      isRead={!isInitial(sent)}
      waiting={<StudioBlockLoading height={320} />}
    >
      {!isInitial(sent) && (
        <ChooseAndSend
          {...{ asked, author }}
          sent={getOrElse(sent, () => [])}
        />
      )}
    </StudioTogether>
  );
}

interface ChooseAndSendProps {
  asked: MarketAsked;
  sent: Parameters<typeof SentModules>[0]["sent"];
  author: string;
}

function ChooseAndSend({ asked, sent, author }: ChooseAndSendProps) {
  const t = useWords();
  const sendable = sendableOf(
    useAtomValue(ownEffectsAtom),
    useAtomValue(presetsAtom),
  );
  const chosen =
    sendable.find(({ id }) => id === asked.module) ?? sendable.at(0);
  const before = sent.find(({ module }) => module === chosen?.id);
  return (
    <div className="flex flex-col gap-6">
      {chosen ? (
        <>
          <WhatToSend {...{ asked, chosen, sendable }} />
          <SendForm
            key={`${chosen.id} ${before?.number ?? 0}`}
            {...{ author, before }}
            sendable={chosen}
          />
        </>
      ) : (
        <EmptyState
          title={t("market.nothing")}
          description={t("market.nothingHint")}
        />
      )}
      <SentModules sent={sent} />
    </div>
  );
}

function WhatToSend({
  asked,
  chosen,
  sendable,
}: {
  asked: MarketAsked;
  chosen: Sendable;
  sendable: readonly Sendable[];
}) {
  const t = useWords();
  const navigate = useNavigate();
  const nameOf = ({ name, content }: Sendable): string =>
    t(content._tag === "preset" ? "market.presetNamed" : "market.effectNamed", {
      name: name ?? t("effects.unnamed"),
    });
  return (
    <Selector
      label={t("market.what")}
      options={sendable.map((one) => ({ value: one.id, label: nameOf(one) }))}
      value={chosen.id}
      onChange={(module) =>
        void navigate({
          to: "/modules/send",
          search: { ...asked, module },
          replace: true,
          resetScroll: false,
        })
      }
    />
  );
}
