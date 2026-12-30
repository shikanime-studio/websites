import type { WaitingVersion } from "@shikanime-studio/fade-sdk/shared-module";
import type { Tried } from "../../lib/plugins/tried";
import { useContentChecks } from "../../hooks/market/useContentChecks";
import { useWords } from "../../i18n/messages";
import { TriedPicture } from "../plugins/TriedPicture";
import { TrySliders } from "../plugins/TrySliders";
import { CheckList } from "./CheckList";
import { ContentText } from "./ContentText";
import { ReviewButtons } from "./ReviewButtons";
import { WhatChanged } from "./WhatChanged";

/** All that an admin looks at before everyone can add a version. */
export function ReviewVersion({ version }: { version: WaitingVersion }) {
  const t = useWords();
  const { module, words, content, before } = version;
  const tried: Tried = { ...content, id: module };
  const checks = useContentChecks(content, tried);
  return (
    <div className="grid items-start gap-4 md:grid-cols-2">
      <TriedPicture name={words.name} tried={tried} />
      <div className="flex min-w-0 flex-col gap-3">
        <p className="m-0 wrap-anywhere">{words.about}</p>
        <p className="studio-setting__hint m-0">
          {words.tags.map((tag) => t(`tag.${tag}`)).join(" · ")}
        </p>
        <TrySliders tried={tried} />
        <CheckList checks={checks} />
        {before ? (
          <WhatChanged after={content} before={before} />
        ) : (
          <ContentText content={content} />
        )}
        <ReviewButtons version={version} />
      </div>
    </div>
  );
}
