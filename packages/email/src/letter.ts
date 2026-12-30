import type { Language } from "@shikanime-studio/design/i18n/languages";
import type { Email } from "./email";
import { escaped } from "./internal/escaped";

/** A line under the letter, which may lead somewhere. */
export interface Note {
  readonly text: string;
  readonly url?: string;
}

/** What an email says. All of it is plain text, whoever wrote it. */
export interface Letter {
  readonly language: Language;
  /** Whose news it is, over the title: the name of the app. */
  readonly app: string;
  readonly title: string;
  readonly paragraphs: ReadonlyArray<string>;
  /** The one thing to press. */
  readonly action: { readonly label: string; readonly url: string };
  /** Why it came, and where to end it. */
  readonly notes: ReadonlyArray<Note>;
}

const font =
  "font-family:ui-sans-serif,system-ui,-apple-system,'Segoe UI',Roboto,'Hiragino Sans','Noto Sans JP',sans-serif";

const link = (url: string, text: string, style: string) =>
  `<a href="${escaped(url)}" style="${style}">${escaped(text)}</a>`;

const paragraph = (text: string) =>
  `<p style="margin:0 0 16px;font-size:16px;line-height:1.5;white-space:pre-line">${escaped(text)}</p>`;

const note = ({ text, url }: Note) =>
  `<p style="margin:0 0 6px;font-size:13px;line-height:1.5;color:#6b6b6b">${
    url === undefined
      ? escaped(text)
      : link(url, text, "color:#6b6b6b;text-decoration:underline")
  }</p>`;

const html = ({ language, app, title, paragraphs, action, notes }: Letter) =>
  `<!doctype html>
<html lang="${language}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<meta name="color-scheme" content="light">
<title>${escaped(title)}</title>
</head>
<body style="margin:0;padding:24px 16px;background:#ffffff;color:#111111;${font}">
<div style="max-width:480px;margin:0 auto;overflow-wrap:anywhere">
<p style="margin:0 0 24px;font-size:13px;color:#6b6b6b">${escaped(app)}</p>
<h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;font-weight:600">${escaped(title)}</h1>
${paragraphs.map(paragraph).join("\n")}
<p style="margin:24px 0 32px">${link(
    action.url,
    action.label,
    "display:inline-block;padding:12px 20px;border-radius:8px;background:#111111;color:#ffffff;font-size:16px;text-decoration:none",
  )}</p>
<hr style="margin:0 0 16px;border:0;border-top:1px solid #e5e5e5">
${notes.map(note).join("\n")}
</div>
</body>
</html>
`;

const text = ({ app, title, paragraphs, action, notes }: Letter) =>
  [
    app,
    title,
    ...paragraphs,
    `${action.label}\n${action.url}`,
    "-- ",
    ...notes.map(({ text, url }) =>
      url === undefined ? text : `${text}\n${url}`,
    ),
  ].join("\n\n");

/**
 * The two forms of a letter, for an `Email`. It has no pictures, so nobody can
 * tell from it whether it was opened.
 */
export const make = (letter: Letter): Pick<Email, "html" | "text"> => ({
  html: html(letter),
  text: text(letter),
});
