import type { ProfileDraft } from "../lib/draft";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Switch } from "@astryxdesign/core/Switch";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Cause } from "effect";
import {
  getOrElse,
  isFailure,
  isInitial,
  isWaiting,
} from "effect/reactivity/AsyncResult";
import { useState } from "react";
import { myProfileAtom, sessionAtom } from "../lib/atoms";
import { EMPTY_PROFILE, profileDraftAtom } from "../lib/draft";
import { Client } from "../rpc/client";
import { ApiError } from "../rpc/contract";

export const Route = createFileRoute("/profile")({
  component: ProfileEditorPage,
});

const AT_PREFIX = /^@/;

function ProfileEditorPage() {
  const session = useAtomValue(sessionAtom);
  const signedIn = !isFailure(session) && !isInitial(session) && session.value;
  const [saved, setSaved] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const profile = useAtomValue(myProfileAtom);
  const [draft, setDraft] = useAtom(profileDraftAtom);
  // What was just saved, until it has been read back.
  const [sent, setSent] = useState<ProfileDraft | null>(null);
  const shown: ProfileDraft =
    draft ??
    (isWaiting(profile) ? sent : null) ??
    getOrElse(profile, () => null) ??
    EMPTY_PROFILE;
  const { slug, headline, bio, location, instagram, acceptRequests, links } =
    shown;
  const change = (patch: Partial<ProfileDraft>) => {
    setDraft((current) => ({ ...(current ?? shown), ...patch }));
  };
  const saveMyProfile = useAtomSet(Client.mutation("saveMyProfile"), {
    mode: "promiseExit",
  });

  if (!signedIn) {
    return (
      <div className="studio-shell py-16 text-center">
        <p className="text-secondary text-[13px]">
          Sign in to edit your public profile.
        </p>
      </div>
    );
  }

  async function save() {
    setSaving(true);
    setSaved(false);
    setFailure(null);
    const exit = await saveMyProfile({
      payload: {
        slug,
        headline,
        bio,
        location,
        instagram: instagram.replace(AT_PREFIX, ""),
        links: links.filter((link) => link.label && link.url),
        acceptRequests,
      },
      reactivityKeys: ["myProfile"],
    });
    setSaving(false);
    if (exit._tag === "Success") {
      setSaved(true);
      setSent(shown);
      setDraft(null);
    } else {
      const error = Cause.squash(exit.cause);
      setFailure(
        error instanceof ApiError
          ? error.message
          : "Could not save. Try again.",
      );
    }
  }

  return (
    <div className="studio-shell max-w-2xl py-10">
      <header className="flex flex-col gap-1.5">
        <p className="studio-label">Public profile</p>
        <h1 className="studio-title">Your page</h1>
        <p className="text-secondary text-[12.5px]">
          One link for everything: who you are, what is coming up, and the work
          you have delivered.
        </p>
      </header>

      <div className="mt-6 flex flex-col gap-5">
        <Card padding={6}>
          <div className="flex flex-col gap-5">
            <TextInput
              description="Your page lives at /<handle>"
              isRequired
              label="Handle"
              onChange={(slug) => {
                change({ slug });
              }}
              placeholder="shikanime"
              value={slug}
            />
            {slug ? (
              <a
                className="text-accent -mt-3 block text-[12px] hover:underline"
                href={`/${slug}`}
                rel="noopener noreferrer"
                target="_blank"
              >
                Open your page →
              </a>
            ) : null}
            <TextInput
              isOptional
              label="Headline"
              onChange={(headline) => {
                change({ headline });
              }}
              placeholder="Cosplay & portrait photographer — Paris"
              value={headline}
            />
            <TextArea
              isOptional
              label="Short bio"
              onChange={(bio) => {
                change({ bio });
              }}
              rows={3}
              value={bio}
            />
            <TextInput
              isOptional
              label="Based in"
              onChange={(location) => {
                change({ location });
              }}
              placeholder="Paris, France"
              value={location}
            />
            <TextInput
              description="Handle without @ — links to instagram.com/<handle>"
              isOptional
              label="Instagram"
              onChange={(instagram) => {
                change({ instagram });
              }}
              placeholder="shikanime"
              value={instagram}
            />
            <Switch
              label="Accept new requests"
              onChange={(checked) => {
                change({ acceptRequests: checked });
              }}
              value={acceptRequests}
            />
          </div>
        </Card>

        <Card padding={6}>
          <p className="studio-label">Links</p>
          <div className="mt-3 flex flex-col gap-3">
            {links.map((link, index) => (
              <div className="flex gap-2" key={index}>
                <TextInput
                  isRequired
                  label="Label"
                  onChange={(label) => {
                    change({
                      links: links.map((item, i) =>
                        i === index ? { ...item, label } : item,
                      ),
                    });
                  }}
                  placeholder="Portfolio"
                  value={link.label}
                />
                <TextInput
                  isRequired
                  label="URL"
                  onChange={(url) => {
                    change({
                      links: links.map((item, i) =>
                        i === index ? { ...item, url } : item,
                      ),
                    });
                  }}
                  placeholder="https://…"
                  value={link.url}
                />
                <Button
                  aria-label="Remove link"
                  icon={<span aria-hidden>×</span>}
                  label="Remove"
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
                label="Add link"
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

      <div className="mt-5 flex items-center gap-3">
        <Button
          isDisabled={saving || slug.trim().length < 2}
          isLoading={saving}
          label="Save profile"
          onClick={() => {
            void save();
          }}
          variant="primary"
        />
        {saved ? (
          <span className="text-secondary text-[12px]">Saved.</span>
        ) : null}
        {failure ? (
          <span className="text-[12px]" role="alert">
            {failure}
          </span>
        ) : null}
        <Link className="text-secondary text-[12px] hover:underline" to="/">
          Back to the board
        </Link>
      </div>
    </div>
  );
}
