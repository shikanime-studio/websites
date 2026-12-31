import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { useAtomValue } from "@effect/atom-react";
import { matchWithError } from "effect/reactivity/AsyncResult";
import { useWords } from "../../i18n/messages";
import { projectAtom } from "../../lib/sharing/sharing-atoms";
import { SharedFrame } from "./SharedFrame";
import { SharedProjectParts } from "./SharedProjectParts";

interface SharedProjectPageProps {
  readonly project: string;
  /** Which of its folders is open. */
  readonly folder: string | undefined;
}

/** One shared project, for who is in it. */
export function SharedProjectPage({ project, folder }: SharedProjectPageProps) {
  return (
    <SharedFrame address={`/shared/${project}`}>
      <Found folder={folder} project={project} />
    </SharedFrame>
  );
}

function Found({ project, folder }: SharedProjectPageProps) {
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
    onSuccess: ({ value }) => (
      <SharedProjectParts folder={folder} project={value} />
    ),
  });
}
