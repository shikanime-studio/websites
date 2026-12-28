import type { ProfileDraft } from "../lib/draft";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Switch } from "@astryxdesign/core/Switch";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtom, useAtomValue } from "@effect/atom-react";
import { useStudioUser } from "@shikanime-studio/app/auth/client";
import { ChangeRefused } from "@shikanime-studio/app/outbox";
import { WaitingNote } from "@shikanime-studio/app/waiting-changes";
import { StudioContentLoading } from "@shikanime-studio/design";
import { createFileRoute } from "@tanstack/react-router";
import { Cause } from "effect";
import { getOrElse, isInitial, isWaiting } from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { useWords } from "../i18n/messages";
import { myProfileAtom } from "../lib/atoms";
import { profileWith } from "../lib/changes";
import { EMPTY_PROFILE, profileDraftAtom } from "../lib/draft";
import { outbox, useChange, useChanges } from "../lib/outbox";

export const Route = createFileRoute("/profile")({
  component: ProfileEditorPage,
});

const AT_PREFIX = /^@/;
const INSTAGRAM = "Instagram";
const SAMPLE = { handle: "shikanime", location: "Paris", url: "https://…" };

function ProfileEditorPage() {
  const t = useWords();
  const user = useStudioUser();
  const [saved, setSaved] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const profile = useAtomValue(myProfileAtom);
  const changes = useChanges();
  const known = getOrElse(profile, () => null);
  const [draft, setDraft] = useAtom(profileDraftAtom);
  // What was just saved, until it has been read back.
  const [sent, setSent] = useState<ProfileDraft | null>(null);
  const shown: ProfileDraft =
    draft ??
    (isWaiting(profile) ? sent : null) ??
    (known && profileWith(known, changes)) ??
    EMPTY_PROFILE;
  const { slug, headline, bio, location, instagram, acceptRequests, links } =
    shown;
  const change = (patch: Partial<ProfileDraft>) => {
    setDraft((current) => ({ ...(current ?? shown), ...patch }));
  };
  const perform = useChange();

  // Over an empty form, which would be saved in place of what is not read yet.
  const isLoading =
    user === undefined || (draft === null && isInitial(profile));

  if (user === null) {
    return (
      <div className="studio-shell py-16 text-center">
        <p className="text-secondary text-sm">{t("profile.signIn")}</p>
      </div>
    );
  }

  async function save() {
    setSaving(true);
    setSaved(false);
    setFailure(null);
    const exit = await perform({
      _tag: "saveMyProfile",
      slug,
      headline,
      bio,
      location,
      instagram: instagram.replace(AT_PREFIX, ""),
      links: links.filter((link) => link.label && link.url),
      acceptRequests,
    });
    setSaving(false);
    if (exit._tag === "Success") {
      setSaved(exit.value === "sent");
      setSent(shown);
      setDraft(null);
    } else {
      const error = Cause.squash(exit.cause);
      setFailure(
        (error instanceof ChangeRefused && error.reason) ||
          t("profile.saveFailed"),
      );
    }
  }

  const header = (
    <header className="flex flex-col gap-1.5">
      <p className="studio-label">{t("profile.kicker")}</p>
      <h1 className="studio-title">{t("profile.title")}</h1>
      <p className="text-secondary text-[12.5px]">{t("profile.intro")}</p>
    </header>
  );
  if (isLoading) {
    return (
      <div className="studio-shell max-w-2xl py-10">
        {header}
        <div className="mt-6">
          <StudioContentLoading />
        </div>
      </div>
    );
  }

  return (
    <div className="studio-shell max-w-2xl py-10">
      {header}

      <div className="mt-6 flex flex-col gap-5">
        <Card padding={6}>
          <div className="flex flex-col gap-5">
            <TextInput
              description={t("profile.handleHint")}
              isRequired
              label={t("profile.handle")}
              onChange={(slug) => {
                change({ slug });
              }}
              placeholder={SAMPLE.handle}
              value={slug}
            />
            {slug ? (
              <a
                className="text-accent -mt-3 block text-xs hover:underline"
                href={`/${slug}`}
                rel="noopener noreferrer"
                target="_blank"
              >
                {t("profile.open")} →
              </a>
            ) : null}
            <TextInput
              isOptional
              label={t("profile.headline")}
              onChange={(headline) => {
                change({ headline });
              }}
              placeholder={t("profile.headlinePlaceholder")}
              value={headline}
            />
            <TextArea
              isOptional
              label={t("profile.bio")}
              onChange={(bio) => {
                change({ bio });
              }}
              rows={3}
              value={bio}
            />
            <TextInput
              isOptional
              label={t("profile.location")}
              onChange={(location) => {
                change({ location });
              }}
              placeholder={SAMPLE.location}
              value={location}
            />
            <TextInput
              description={t("profile.instagramHint")}
              isOptional
              label={INSTAGRAM}
              onChange={(instagram) => {
                change({ instagram });
              }}
              placeholder={SAMPLE.handle}
              value={instagram}
            />
            <Switch
              label={t("profile.accept")}
              onChange={(checked) => {
                change({ acceptRequests: checked });
              }}
              value={acceptRequests}
            />
          </div>
        </Card>

        <Card padding={6}>
          <p className="studio-label">{t("profile.links")}</p>
          <div className="mt-3 flex flex-col gap-3">
            {links.map((link, index) => (
              <div className="flex gap-2" key={index}>
                <TextInput
                  isRequired
                  label={t("profile.linkLabel")}
                  onChange={(label) => {
                    change({
                      links: links.map((item, i) =>
                        i === index ? { ...item, label } : item,
                      ),
                    });
                  }}
                  placeholder={t("profile.linkPlaceholder")}
                  value={link.label}
                />
                <TextInput
                  isRequired
                  label={t("profile.linkUrl")}
                  onChange={(url) => {
                    change({
                      links: links.map((item, i) =>
                        i === index ? { ...item, url } : item,
                      ),
                    });
                  }}
                  placeholder={SAMPLE.url}
                  value={link.url}
                />
                <Button
                  aria-label={t("profile.removeLink")}
                  icon={<span aria-hidden>×</span>}
                  label={t("profile.remove")}
                  onClick={() => {
                    change({ links: links.filter((_, i) => i !== index) });
                  }}
                  size="sm"
                  variant="ghost"
                />
              </div>
            ))}
            {links.length < 8 ? (
              <Button
                label={t("profile.addLink")}
                onClick={() => {
                  change({ links: [...links, { label: "", url: "" }] });
                }}
                size="sm"
                variant="secondary"
              />
            ) : null}
          </div>
        </Card>
      </div>

      <div className="mt-5 flex flex-col">
        <WaitingNote
          isAbout={({ _tag }) => _tag === "saveMyProfile"}
          outbox={outbox}
        />
      </div>

      <div className="mt-5 flex items-center gap-3">
        <Button
          isDisabled={saving || slug.trim().length < 2}
          isLoading={saving}
          label={t("profile.save")}
          onClick={() => {
            void save();
          }}
          variant="primary"
        />
        {saved ? (
          <span className="text-secondary text-xs">{t("profile.saved")}</span>
        ) : null}
        {failure ? (
          <span className="text-xs" role="alert">
            {failure}
          </span>
        ) : null}
      </div>
    </div>
  );
}
