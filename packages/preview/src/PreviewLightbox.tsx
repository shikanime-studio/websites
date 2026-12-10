import { useHotkey } from "@tanstack/react-hotkeys";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

interface PreviewLightboxProps {
  /** Navigable image URLs, in gallery order. */
  images: ReadonlyArray<string>;
  /** Index of the open image, or null when closed. */
  open: number | null;
  onOpen: (index: number | null) => void;
  alt: string;
}

/**
 * Full-viewport image viewer with prev/next arrows and hotkey navigation
 * (←/→ via TanStack Hotkeys; Escape via the native dialog cancel).
 * Render always; visible when `open` is non-null.
 * Backdrop click closes; the image and controls stop propagation.
 */
export function PreviewLightbox({
  images,
  open,
  onOpen,
  alt,
}: PreviewLightboxProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const isOpen = open !== null && open >= 0 && open < images.length;
  const index = isOpen ? (open as number) : 0;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      dialog.showModal();
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  useHotkey("ArrowLeft", () => onOpen(index - 1), {
    enabled: isOpen && index > 0,
  });
  useHotkey("ArrowRight", () => onOpen(index + 1), {
    enabled: isOpen && index < images.length - 1,
  });

  return createPortal(
    // Backdrop-click-to-close: Escape and ←/→ already cover keyboard paths
    // (dialog cancel + hotkeys); a11y rules flag the bare onClick otherwise.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <dialog
      className="bg-black/90 p-4 backdrop:backdrop-blur-sm"
      onClose={() => onOpen(null)}
      onClick={() => onOpen(null)}
      ref={dialogRef}
    >
      <div className="relative flex h-full w-full items-center justify-center">
        {isOpen ? (
          // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
          <img
            alt={alt}
            className="max-h-full max-w-full object-contain"
            onClick={(event) => event.stopPropagation()}
            src={images[index]}
          />
        ) : null}
        {isOpen && index > 0 ? (
          <button
            aria-label="Previous image"
            className="absolute top-1/2 left-2 -translate-y-1/2 rounded-full bg-white/10 p-2 text-white"
            onClick={(event) => {
              event.stopPropagation();
              onOpen(index - 1);
            }}
            type="button"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
        ) : null}
        {isOpen && index < images.length - 1 ? (
          <button
            aria-label="Next image"
            className="absolute top-1/2 right-2 -translate-y-1/2 rounded-full bg-white/10 p-2 text-white"
            onClick={(event) => {
              event.stopPropagation();
              onOpen(index + 1);
            }}
            type="button"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        ) : null}
        {isOpen && images.length > 1 ? (
          <span className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-white/10 px-3 py-1 text-xs text-white">
            {`${String(index + 1)} / ${String(images.length)}`}
          </span>
        ) : null}
        <button
          aria-label="Close preview"
          className="absolute top-2 right-2 rounded-full bg-white/10 p-2 text-white"
          onClick={(event) => {
            event.stopPropagation();
            onOpen(null);
          }}
          type="button"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
    </dialog>,
    document.body,
  );
}
