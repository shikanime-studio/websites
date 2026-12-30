import type { ReactNode } from "react";
import { IconButton } from "@astryxdesign/core/IconButton";
import * as stylex from "@stylexjs/stylex";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { usePreviewWords } from "../../words";

const styles = stylex.create({
  // Dark in both modes, since it sits on the picture.
  button: { backgroundColor: "rgb(0 0 0 / 40%)" },
});

interface PreviewDialogProps {
  open: boolean;
  /** What is shown. */
  label: string;
  /** Which one of several it is. */
  place?: string | undefined;
  /** What can be done with it, beside the button that closes. */
  actions?: ReactNode;
  onClose: () => void;
  /** Left out when there is nothing on that side. */
  onPrevious?: (() => void) | undefined;
  onNext?: (() => void) | undefined;
  children: ReactNode;
}

/**
 * The whole window for one thing to look at, over everything else. Escape, the
 * button and a click beside it close it.
 */
export function PreviewDialog({
  open,
  label,
  place,
  actions,
  onClose,
  onPrevious,
  onNext,
  children,
}: PreviewDialogProps) {
  const words = usePreviewWords();
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      // Or the browser chooses the first button, and opens its bubble. React
      // does not write this attribute.
      dialog.firstElementChild?.setAttribute("autofocus", "");
      dialog.showModal();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      aria-label={label}
      className="text-primary m-0 h-dvh max-h-none w-dvw max-w-none border-0 bg-black p-0 scheme-dark"
      onClose={onClose}
      ref={ref}
    >
      {open ? (
        <div className="flex h-full w-full flex-col outline-none" tabIndex={-1}>
          <header className="flex shrink-0 items-center gap-2 py-2 pr-2 pl-4 text-white">
            <span className="min-w-0 flex-1 truncate text-sm">{label}</span>
            {place ? (
              <span className="shrink-0 px-2 font-mono text-xs">{place}</span>
            ) : null}
            {actions}
            <DialogButton label={words.close} onClick={onClose} icon={X} />
          </header>
          <Stage onClose={onClose} onNext={onNext} onPrevious={onPrevious}>
            {children}
          </Stage>
        </div>
      ) : null}
    </dialog>
  );
}

type StageProps = Pick<
  PreviewDialogProps,
  "children" | "onClose" | "onNext" | "onPrevious"
>;

/** The room below the bar, with the way to the others at its sides. */
function Stage({ children, onClose, onNext, onPrevious }: StageProps) {
  const words = usePreviewWords();
  return (
    // Escape and the button do the same for those without a mouse.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
    <div
      className="relative flex min-h-0 flex-1 items-center justify-center px-2 pb-2 sm:px-20 sm:pb-6"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {children}
      {onPrevious ? (
        <div className="absolute left-4">
          <DialogButton
            label={words.previous}
            onClick={onPrevious}
            icon={ChevronLeft}
          />
        </div>
      ) : null}
      {onNext ? (
        <div className="absolute right-4">
          <DialogButton
            label={words.next}
            onClick={onNext}
            icon={ChevronRight}
          />
        </div>
      ) : null}
    </div>
  );
}

interface DialogButtonProps {
  label: string;
  onClick: () => void;
  icon: typeof X;
}

function DialogButton({ label, onClick, icon: Icon }: DialogButtonProps) {
  return (
    <IconButton
      icon={<Icon className="text-on-dark h-6 w-6" />}
      label={label}
      onClick={onClick}
      tooltip={label}
      variant="ghost"
      xstyle={styles.button}
    />
  );
}
