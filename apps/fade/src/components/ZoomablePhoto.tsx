/* eslint-disable jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-noninteractive-tabindex --
   What scrolls has to take the keyboard, and no role says "a photo to move". */
import type { KeyboardEvent, PointerEvent } from "react";
import type { FileItem } from "../lib/fs";
import type { Point } from "../lib/zoom";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useEffect, useRef } from "react";
import {
  brushAtom,
  isPaintingAtom,
  paintActionAtom,
} from "../lib/brush-atoms";
import {
  closeUpAtom,
  closeUpFrameAtom,
  viewportAtom,
  zoomActionAtom,
} from "../lib/zoom-atoms";
import { BrushRing } from "./BrushRing";
import { PhotoCanvas } from "./PhotoCanvas";
import { ZoomControls } from "./ZoomControls";

interface ZoomablePhotoProps {
  fileItem: FileItem;
  /** All of the photo, as large as the window. */
  bitmap: ImageBitmap;
  onDoubleClick: () => void;
}

/** A step of the wheel makes the photo about a fifth larger. */
const WheelSpeed = 0.002;
/** Browsers report a wheel in lines or in pixels. */
const LineHeight = 16;
/** Part of the viewport that an arrow key moves by. */
const KeyStep = 0.1;
const KeyMoves: Readonly<Record<string, readonly [number, number]>> = {
  ArrowLeft: [1, 0],
  ArrowRight: [-1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
};

/** Where a pointer is in an element, in pixels of the screen. */
function pointIn(
  element: Element,
  { clientX, clientY }: { clientX: number; clientY: number },
): Point {
  const { left, top } = element.getBoundingClientRect();
  return {
    x: (clientX - left) * devicePixelRatio,
    y: (clientY - top) * devicePixelRatio,
  };
}

/** The middle of some pointers, and how far the first two are apart. */
function gripOf(pointers: ReadonlyMap<number, Point>) {
  const [first, second = first] = [...pointers.values()];
  if (!first || !second) return null;
  return {
    at: { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 },
    apart: Math.hypot(first.x - second.x, first.y - second.y),
  };
}

/** Tells how large an element is, and hears its wheel. */
function useStage() {
  const stageRef = useRef<HTMLDivElement>(null);
  const setViewport = useAtomSet(viewportAtom);
  const zoom = useAtomSet(zoomActionAtom);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const observer = new ResizeObserver(() => {
      const ratio = devicePixelRatio;
      setViewport({
        width: Math.round(stage.clientWidth * ratio),
        height: Math.round(stage.clientHeight * ratio),
        ratio,
      });
    });
    observer.observe(stage);

    // React listens without a way to stop the page itself from zooming.
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? LineHeight : 1;
      const [x, y] = [event.deltaX * unit, event.deltaY * unit];
      // A pinch on a trackpad arrives as a wheel with the control key.
      if (event.ctrlKey || event.metaKey) {
        const factor = Math.exp(-y * WheelSpeed);
        zoom({ _tag: "by", factor, at: pointIn(stage, event) });
      } else {
        const ratio = devicePixelRatio;
        zoom({ _tag: "pan", x: -x * ratio, y: -y * ratio });
      }
    };
    stage.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      observer.disconnect();
      stage.removeEventListener("wheel", onWheel);
    };
  }, [setViewport, zoom]);

  return stageRef;
}

/** Where pointers are on the photo, as fractions of it. */
function placesIn(stage: Element, event: PointerEvent): Point[] {
  const photo = stage.querySelector("canvas")!.getBoundingClientRect();
  // The browser tells of several moves at once, and a curve needs them all.
  const moves = event.nativeEvent.getCoalescedEvents?.() ?? [];
  return (moves.length > 0 ? moves : [event]).map(({ clientX, clientY }) => ({
    x: (clientX - photo.left) / photo.width,
    y: (clientY - photo.top) / photo.height,
  }));
}

/**
 * Drag with one pointer to move the photo, or to paint with the brush. Two
 * pinch it.
 */
function usePointers() {
  const zoom = useAtomSet(zoomActionAtom);
  const paint = useAtomSet(paintActionAtom);
  const isPainting = useAtomValue(isPaintingAtom);
  const { erase } = useAtomValue(brushAtom);
  const isStrokeRef = useRef(false);
  const pointersRef = useRef(new Map<number, Point>());
  const forget = ({ pointerId }: PointerEvent) => {
    pointersRef.current.delete(pointerId);
    isStrokeRef.current = false;
  };
  return {
    onPointerDown: (event: PointerEvent) => {
      if (event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      const at = pointIn(event.currentTarget, event);
      pointersRef.current.set(event.pointerId, at);
      if (isStrokeRef.current) paint({ _tag: "undo" });
      isStrokeRef.current = isPainting && pointersRef.current.size === 1;
      if (isStrokeRef.current) {
        const [start] = placesIn(event.currentTarget, event);
        paint({ _tag: "start", at: start!, erase: erase !== event.altKey });
      }
    },
    onPointerMove: (event: PointerEvent) => {
      const pointers = pointersRef.current;
      if (!pointers.has(event.pointerId)) return;
      const before = gripOf(pointers)!;
      pointers.set(event.pointerId, pointIn(event.currentTarget, event));
      if (isStrokeRef.current) {
        paint({ _tag: "move", to: placesIn(event.currentTarget, event) });
        return;
      }
      const now = gripOf(pointers)!;
      const [x, y] = [now.at.x - before.at.x, now.at.y - before.at.y];
      zoom({ _tag: "pan", x, y });
      if (before.apart > 0 && now.apart > 0) {
        const factor = now.apart / before.apart;
        zoom({ _tag: "by", factor, at: now.at });
      }
    },
    onPointerUp: forget,
    onLostPointerCapture: forget,
  };
}

/** The photo, to look at as a whole or up close. */
export function ZoomablePhoto({
  fileItem,
  bitmap,
  onDoubleClick,
}: ZoomablePhotoProps) {
  const stageRef = useStage();
  const pointers = usePointers();
  const zoom = useAtomSet(zoomActionAtom);
  const isClose = useAtomValue(closeUpAtom) !== null;
  const isPainting = useAtomValue(isPaintingAtom);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const move = KeyMoves[event.key];
    if (!move || !isClose) return;
    // Otherwise it would also go to another photo.
    event.preventDefault();
    const { clientWidth, clientHeight } = event.currentTarget;
    const by = KeyStep * devicePixelRatio;
    zoom({
      _tag: "pan",
      x: move[0] * clientWidth * by,
      y: move[1] * clientHeight * by,
    });
  };

  return (
    <div className="relative h-full w-full">
      <div
        ref={stageRef}
        role="group"
        aria-label={isClose ? "Photo, zoomed in" : "Photo"}
        tabIndex={isClose ? 0 : -1}
        className={`relative flex h-full w-full touch-none items-center justify-center ${isClose ? "overflow-hidden" : ""} ${isPainting ? "cursor-none" : isClose ? "cursor-grab active:cursor-grabbing" : ""}`}
        {...pointers}
        onKeyDown={onKeyDown}
        onDoubleClick={isPainting ? undefined : onDoubleClick}
      >
        {isClose ? (
          <CloseUp fileItem={fileItem} bitmap={bitmap} />
        ) : (
          <PhotoCanvas
            bitmap={bitmap}
            label={fileItem.handle.name}
            className="animate-fade-in max-h-full max-w-full rounded-lg object-contain shadow-2xl"
          />
        )}
        {isPainting && <BrushRing />}
      </div>
      <ZoomControls />
    </div>
  );
}

/** All of the photo, enlarged, with what is in view drawn sharply over it. */
function CloseUp({
  fileItem,
  bitmap,
}: Pick<ZoomablePhotoProps, "fileItem" | "bitmap">) {
  const closeUp = useAtomValue(closeUpAtom);
  const frame = useAtomValue(closeUpFrameAtom(fileItem));
  if (!closeUp) return null;
  const { place, scale, ratio } = closeUp;
  const sharp = AsyncResult.getOrElse(frame, () => null);
  const box = (left: number, top: number, width: number, height: number) => ({
    left: left / ratio,
    top: top / ratio,
    width: width / ratio,
    height: height / ratio,
  });
  const across = sharp && place.width / sharp.whole.width;
  const down = sharp && place.height / sharp.whole.height;

  return (
    <div
      className="absolute"
      style={box(place.left, place.top, place.width, place.height)}
    >
      <PhotoCanvas
        bitmap={bitmap}
        label={fileItem.handle.name}
        className="h-full w-full max-w-none"
      />
      {sharp && across && down && (
        <PhotoCanvas
          bitmap={sharp.bitmap}
          className="absolute max-w-none"
          style={{
            ...box(
              sharp.area.left * across,
              sharp.area.top * down,
              sharp.area.width * across,
              sharp.area.height * down,
            ),
            // Above full size, show the pixels as they are.
            imageRendering: scale > 1 ? "pixelated" : "auto",
          }}
        />
      )}
    </div>
  );
}
