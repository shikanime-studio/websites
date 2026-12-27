import type { MessageKey } from "../../i18n/messages";
import type { Picked } from "../../lib/projects/project-atoms";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { IconButton } from "@astryxdesign/core/IconButton";
import { Layout, LayoutContent, LayoutFooter } from "@astryxdesign/core/Layout";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtom } from "@effect/atom-react";
import { useNavigate } from "@tanstack/react-router";
import { Cause, Exit, Option } from "effect";
import { X } from "lucide-react";
import { useState } from "react";
import { useWords } from "../../i18n/messages";
import { createProjectAtom } from "../../lib/projects/project-atoms";
import { AddPhotos } from "./AddPhotos";

const reasonOf = (tag: string | undefined): MessageKey => {
  if (tag === "Full") return "project.full";
  return tag === "NothingPicked" ? "project.gone" : "project.failed";
};

/** Asks for a name and photos, and opens the project that they make. */
export function NewProject({
  isOpen,
  onClose,
  picked,
}: {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  /** What is in it from the start. */
  readonly picked?: Picked | undefined;
}) {
  const t = useWords();
  return (
    <Dialog
      aria-label={t("project.new")}
      isOpen={isOpen}
      onOpenChange={(open) => (open ? null : onClose())}
      purpose="form"
      width={520}
    >
      {isOpen && <Form first={picked} onClose={onClose} />}
    </Dialog>
  );
}

function Form({
  first,
  onClose,
}: {
  first: Picked | undefined;
  onClose: () => void;
}) {
  const t = useWords();
  const [name, setName] = useState("");
  const [picked, setPicked] = useState<readonly Picked[]>(first ? [first] : []);
  const [error, setError] = useState<MessageKey | null>(null);
  const [creating, create] = useAtom(createProjectAtom, {
    mode: "promiseExit",
  });
  const navigate = useNavigate();
  const suggested = picked[0]?.name ?? "";

  const submit = async () => {
    if (picked.length === 0 || creating.waiting) return;
    setError(null);
    const exit = await create({ name: name.trim() || suggested, picked });
    if (Exit.isSuccess(exit)) {
      onClose();
      void navigate({ to: "/" });
    } else if (!Cause.hasInterruptsOnly(exit.cause)) {
      const failure = Cause.findErrorOption(exit.cause);
      setError(reasonOf(Option.getOrUndefined(failure)?._tag));
    }
  };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <Layout
        header={
          <DialogHeader
            title={t("project.new")}
            onOpenChange={(open) => (open ? null : onClose())}
          />
        }
        content={
          <LayoutContent>
            <div className="flex flex-col gap-5">
              <TextInput
                label={t("project.name")}
                onChange={setName}
                placeholder={suggested || t("project.nameHint")}
                value={name}
                width="100%"
              />
              <div
                role="group"
                aria-label={t("photos")}
                className="flex flex-col gap-3"
              >
                <Text type="label">{t("photos")}</Text>
                {picked.length > 0 && (
                  <List>
                    {picked.map(({ id, name, count }) => (
                      <ListItem
                        key={id}
                        label={name}
                        description={t("photos.count", { count })}
                        endContent={
                          <IconButton
                            icon={<X className="h-4 w-4" />}
                            isDisabled={creating.waiting}
                            label={t("project.leaveOut", { name })}
                            onClick={() =>
                              setPicked(picked.filter((one) => one.id !== id))
                            }
                            size="sm"
                            variant="ghost"
                          />
                        }
                      />
                    ))}
                  </List>
                )}
                <AddPhotos
                  isDisabled={creating.waiting}
                  onPick={(one) => setPicked((before) => [...before, one])}
                />
                <Text type="supporting">{t("add.copies")}</Text>
              </div>
              {error && <Banner status="error" title={t(error)} />}
            </div>
          </LayoutContent>
        }
        footer={
          <LayoutFooter>
            <Button
              isDisabled={picked.length === 0}
              isLoading={creating.waiting}
              label={t("project.create")}
              type="submit"
              variant="primary"
            />
          </LayoutFooter>
        }
      />
    </form>
  );
}
