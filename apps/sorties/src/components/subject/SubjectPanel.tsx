import type { Subject, SubjectCard } from "@shikanime-studio/sdk/subjects";
import { useLocale } from "@astryxdesign/core/i18n";
import {
  StudioFact,
  StudioFacts,
  StudioLeavingButton,
  StudioLoading,
  StudioPanel,
  StudioPicture,
} from "@shikanime-studio/design";
import { Loaded } from "@shikanime-studio/foundation/loading/loaded";
import { NotLoaded } from "@shikanime-studio/foundation/loading/not-loaded";
import { subjectApps, subjectText } from "@shikanime-studio/sdk/subjects";
import { Tag } from "lucide-react";
import { useWords } from "../../i18n/messages";
import { subjectAtom } from "../../lib/atoms";
import { SUBJECT_SITES } from "../../lib/config";
import { failureOf } from "../../lib/failures";
import { formatDays } from "../../lib/format";

/** What a sortie is about, as the apps that have it tell of it today. */
export function SubjectPanel({ subjects }: { subjects: readonly Subject[] }) {
  const t = useWords();
  if (subjects.length === 0) return null;
  return (
    <StudioPanel icon={<Tag />} label={t("subject.title")}>
      {subjects.map((subject) => (
        <About key={subjectText(subject)} subject={subject} />
      ))}
    </StudioPanel>
  );
}

function About({ subject }: { subject: Subject }) {
  const t = useWords();
  const app = subjectApps[subject.app];
  return (
    <Loaded
      atom={subjectAtom(subject, useLocale())}
      failed={(unread) => (
        <NotLoaded {...unread} own={(error) => t(failureOf(error))} />
      )}
      waiting={<StudioLoading size="sm" />}
    >
      {(card) =>
        card === null ? (
          <p className="text-secondary text-sm">
            {t("subject.unknown", { app })}
          </p>
        ) : (
          <Card app={subject.app} card={card} />
        )
      }
    </Loaded>
  );
}

function Card({ app, card }: { app: Subject["app"]; card: SubjectCard }) {
  const t = useWords();
  const lang = useLocale();
  const { kind, title, days, notes, facts, pictures, path } = card;
  return (
    <>
      <div className="flex flex-col gap-1">
        <p className="studio-label">{kind}</p>
        <p className="font-semibold">{title}</p>
        {days ? (
          <p className="text-secondary text-sm">{formatDays(days, lang)}</p>
        ) : null}
        {notes.map((note) => (
          <p className="text-secondary text-sm" key={note}>
            {note}
          </p>
        ))}
      </div>
      <Facts facts={facts} />
      <Pictures pictures={pictures} />
      <div>
        <StudioLeavingButton
          href={`${SUBJECT_SITES[app]}${path}`}
          label={t("subject.open", { app: subjectApps[app] })}
          size="sm"
          variant="secondary"
        />
      </div>
    </>
  );
}

// Two booths can have one name, and a card has no ids: the place in it is one.
/* eslint-disable react/index-key */

function Facts({ facts }: Pick<SubjectCard, "facts">) {
  if (facts.length === 0) return null;
  return (
    <StudioFacts>
      {facts.map(({ label, value }, at) => (
        <StudioFact key={at} name={label}>
          {value}
        </StudioFact>
      ))}
    </StudioFacts>
  );
}

function Pictures({ pictures }: Pick<SubjectCard, "pictures">) {
  if (pictures === null) return null;
  return (
    <ul aria-label={pictures.label} className="grid grid-cols-3 gap-2">
      {pictures.items.map(({ title, image }, at) => (
        <li className="min-w-0" key={at}>
          {image ? (
            <StudioPicture
              alt=""
              className="bg-surface aspect-square w-full object-cover"
              loading="lazy"
              src={image}
            />
          ) : (
            <div className="bg-surface aspect-square w-full" />
          )}
          <p className="truncate pt-1 text-xs">{title}</p>
        </li>
      ))}
    </ul>
  );
}
