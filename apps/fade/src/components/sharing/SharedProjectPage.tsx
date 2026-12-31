import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { useAtomValue } from "@effect/atom-react";
import { matchWithError } from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { projectAtom } from "../../lib/sharing/sharing-atoms";
import { SharedFrame } from "./SharedFrame";
import { SharedProjectParts } from "./SharedProjectParts";

/** One shared project, for who is in it. */
export function SharedProjectPage({ project }: { project: string }) {
  return (
    <SharedFrame address={`/shared/${project}`}>
      <Found project={project} />
    </SharedFrame>
  );
}

function Found({ project }: { project: string }) {
  const t = useWords();
  const failed = (isGone: boolean) => (
    <EmptyState
      headingLevel={1}
      title={t(isGone ? "sharing.notFound" : "sharing.failed")}
      {...(isGone && { description: t("sharing.notFoundHint") })}
      actions={<Button href="/shared" label={t("sharing.title")} />}
    />
  );
  return matchWithError(useAtomValue(projectAtom(project)), {
    onInitial: () => <Skeleton height={320} />,
    onError: ({ _tag }) => failed(_tag === "ProjectNotFound"),
    onDefect: () => failed(false),
    onSuccess: ({ value }) => <SharedProjectParts project={value} />,
  });
}
