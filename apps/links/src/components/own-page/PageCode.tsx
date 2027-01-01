import type { QrCode } from "../../lib/qr-code/qr-code";
import { StudioActionButton } from "@shikanime-studio/design";
import { useChange } from "@shikanime-studio/foundation/use-change";
import { Download } from "@shikanime-studio/std/browser";
import { Effect } from "effect";
import { useWords } from "../../i18n/messages";
import { pictureOf } from "../../lib/qr-code/picture";
import { Margin, pathOf } from "../../lib/qr-code/qr-code";

/** Wide enough to be printed on a poster. */
const Square = 32;

/** The code of the page, to point a camera at, or to keep as a picture. */
export function PageCode({
  code,
  address,
  name,
}: {
  code: QrCode;
  /** What it opens, for who types it instead. */
  address: string;
  /** What the picture is called. */
  name: string;
}) {
  const t = useWords();
  const { action, change } = useChange();
  const width = code.size + 2 * Margin;
  const save = () =>
    void change(
      () =>
        pictureOf(code, { square: Square }).pipe(
          Effect.flatMap((picture) => Download.save(picture, `${name}.png`)),
          Effect.runPromiseExit,
        ),
      () => t("code.noPicture"),
    );
  return (
    <div className="flex flex-col items-center gap-4">
      {/* Always dark on light: many cameras read no other. */}
      <svg
        aria-label={t("code.title")}
        className="block w-full max-w-80 bg-white text-black"
        role="img"
        shapeRendering="crispEdges"
        viewBox={`${-Margin} ${-Margin} ${width} ${width}`}
      >
        <path d={pathOf(code)} fill="currentColor" />
      </svg>
      <p className="text-center wrap-anywhere">{address}</p>
      <StudioActionButton
        state={action}
        label={t("code.save")}
        onClick={save}
        variant="primary"
        width="100%"
      />
    </div>
  );
}
