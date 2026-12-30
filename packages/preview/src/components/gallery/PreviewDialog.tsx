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
  /** What is shown, for those who do not see it. */
  label: string;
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
    if (open && !dialog.open) dialog.showModal();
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
        // Escape and the button do the same for those without a mouse.
        // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
        <div
          className="flex h-full w-full items-center justify-center p-4 sm:px-20"
          onClick={(event) => {
            if (event.target === event.currentTarget) onClose();
          }}
        >
          {children}
          <div className="absolute top-4 right-4">
            <DialogButton label={words.close} onClick={onClose} icon={X} />
          </div>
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
      ) : null}
    </dialog>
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
