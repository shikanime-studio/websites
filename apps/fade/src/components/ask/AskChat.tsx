import type { Answering } from "./WithModel";
import { ChatLayout, ChatMessageList } from "@astryxdesign/core/Chat";
import { Text } from "@astryxdesign/core/Text";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { useLanguage } from "@shikanime-studio/design/i18n";
import { Interrupt } from "effect/reactivity/Atom";
import { useAddingImages } from "../../hooks/ask/useAddingImages";
import { askAtom, chatAtom, isWorkingAtom } from "../../lib/ask/ask-atoms";
import { Needing } from "../attention/Needing";
import { AskComposer } from "./AskComposer";
import { AskExchange } from "./AskExchange";
import { AskForModule } from "./AskForModule";
import { AskToLook } from "./AskToLook";

/** All that was said, over the field to say more in. */
export function AskChat({ about, otherModel, whyNot, isRemote }: Answering) {
  const chat = useAtomValue(chatAtom);
  const isWorking = useAtomValue(isWorkingAtom);
  const ask = useAtomSet(askAtom);
  const language = useLanguage();
  const images = useAddingImages();
  const composer = (
    <AskComposer
      canAsk={whyNot === undefined}
      images={images}
      onAsk={(text) => ask({ text, added: images.take(), language })}
      onStop={() => ask(Interrupt)}
    />
  );
  return (
    <div className="flex min-h-0 flex-1 flex-col" {...images.dropping}>
      <ChatLayout
        composer={
          isRemote ? <Needing of="connection">{composer}</Needing> : composer
        }
        density="compact"
        // It keeps its room while it isn't there, and the chat has little.
        scrollButton={null}
      >
        <ChatMessageList density="compact" isStreaming={isWorking}>
          <div>
            <Text type="supporting">{whyNot ?? about}</Text> {otherModel}
          </div>
          {chat.map((exchange, at) => (
            <AskExchange
              key={exchange.id}
              exchange={exchange}
              isForgotten={chat[at - 1]?.talk !== exchange.talk && at > 0}
            />
          ))}
          <AskToLook />
          <AskForModule />
        </ChatMessageList>
      </ChatLayout>
    </div>
  );
}
