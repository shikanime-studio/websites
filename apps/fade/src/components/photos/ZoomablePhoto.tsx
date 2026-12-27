/* eslint-disable jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-noninteractive-tabindex --
   What scrolls has to take the keyboard, and no role says "a photo to move". */
import type { KeyboardEvent, PointerEvent } from "react";
import type { FileItem } from "../../lib/photos/fs";
import type { Point } from "../../lib/photos/zoom";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { useEffect, useRef } from "react";
import { useGallery } from "../../hooks/photos/useGallery";
import { useWords } from "../../i18n/messages";
import { isRetouchingAtom } from "../../lib/edits/edits-atoms";
import {
  brushAtom,
  isPaintingAtom,
  paintActionAtom,
} from "../../lib/masks/brush-atoms";
import { isPickingAtom, pickColorsAtom } from "../../lib/masks/range-atoms";
import {
  closeUpAtom,
  closeUpFrameAtom,
  viewportAtom,
  zoomActionAtom,
} from "../../lib/photos/zoom-atoms";
import { retouchActionAtom, spotToolAtom } from "../../lib/retouch/retouch-atoms";
import { BrushRing } from "../masks/BrushRing";
import { SpotMarks } from "../retouch/SpotMarks";
import { ColorPointer } from "../scopes/ColorPointer";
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

/** How far a pointer may slip, in pixels of the page, and still be a click. */
const ClickSlack = 4;
/** The ring that shows where a spot starts to fade. */
const SpotSoftness = 0.25;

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

/** How far a finger has to go across, in pixels of the page, to turn a photo. */
const SwipeDistance = 60;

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

const isOnPhoto = ({ x, y }: Point) =>
  Math.min(x, y) >= 0 && Math.max(x, y) <= 1;

/**
 * Drag with one pointer to move the photo, to paint with the brush, or to pick
 * the colors of a range. Two
 * pinch it. While retouching, what a click or a stroke covers is healed. A
 * finger that sweeps across a photo shown whole goes to the next one.
 */
function usePointers(isClose: boolean) {
  const { navigateNext, navigatePrevious } = useGallery();
  const zoom = useAtomSet(zoomActionAtom);
  const paint = useAtomSet(paintActionAtom);
  const isPainting = useAtomValue(isPaintingAtom);
  const { erase } = useAtomValue(brushAtom);
  const isRetouching = useAtomValue(isRetouchingAtom);
  const retouch = useAtomSet(retouchActionAtom);
  const isPicking = useAtomValue(isPickingAtom);
  const pick = useAtomSet(pickColorsAtom);
  /** Where colors are picked from, until the pointer is let go. */
  const pickedRef = useRef<Point[]>(null);
  const isStrokeRef = useRef(false);
  /** Whether what is under this pointer is about to be healed. */
  const isHealingRef = useRef(false);
  /** Where a click began, until it turns out to be a stroke. */
  const clickRef = useRef<Point>(null);
  /** Where a finger came down that may sweep the photo away. */
  const swipeRef = useRef<Point>(null);
  const pointersRef = useRef(new Map<number, Point>());
  const forget = ({ pointerId }: PointerEvent) => {
    pointersRef.current.delete(pointerId);
    pickedRef.current = null;
    isStrokeRef.current = false;
    isHealingRef.current = false;
    clickRef.current = null;
    swipeRef.current = null;
  };
  return {
    onPointerDown: (event: PointerEvent) => {
      if (event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      const at = pointIn(event.currentTarget, event);
      pointersRef.current.set(event.pointerId, at);
      const isFirst = pointersRef.current.size === 1;
      const canSwipe =
        event.pointerType === "touch" && isFirst && !isClose && !isPainting && !isPicking;
      swipeRef.current =
        canSwipe && !isRetouching
          ? { x: event.clientX, y: event.clientY }
          : null;
      if (isHealingRef.current) retouch({ _tag: "cancel" });
      const [start] = placesIn(event.currentTarget, event);
      isHealingRef.current = isRetouching && isFirst && isOnPhoto(start!);
      if (isHealingRef.current) {
        clickRef.current = { x: event.clientX, y: event.clientY };
        retouch({ _tag: "start", at: start! });
      }
      pickedRef.current = isPicking && isFirst ? [start!] : null;
      if (isStrokeRef.current) paint({ _tag: "undo" });
      isStrokeRef.current = isPainting && isFirst;
      if (isStrokeRef.current) {
        paint({ _tag: "start", at: start!, erase: erase !== event.altKey });
      }
    },
    onPointerMove: (event: PointerEvent) => {
      const pointers = pointersRef.current;
      if (!pointers.has(event.pointerId)) return;
      const click = clickRef.current;
      if (click) {
        const { clientX, clientY } = event;
        const slip = Math.hypot(clientX - click.x, clientY - click.y);
        if (slip <= ClickSlack) return;
        clickRef.current = null;
      }
      const before = gripOf(pointers)!;
      pointers.set(event.pointerId, pointIn(event.currentTarget, event));
      const to = placesIn(event.currentTarget, event);
      if (pickedRef.current) {
        pickedRef.current.push(...to);
        return;
      }
      if (isStrokeRef.current) {
        paint({ _tag: "move", to });
        return;
      }
      if (isHealingRef.current) {
        retouch({ _tag: "paint", to });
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
    onPointerUp: (event: PointerEvent) => {
      if (isHealingRef.current) retouch({ _tag: "heal" });
      if (pickedRef.current) {
        pick({ places: pickedRef.current, isAdding: event.shiftKey });
      }
      const from = swipeRef.current;
      if (from) {
        const across = event.clientX - from.x;
        const down = Math.abs(event.clientY - from.y);
        if (Math.abs(across) >= Math.max(SwipeDistance, 2 * down)) {
          if (across < 0) navigateNext();
          else navigatePrevious();
        }
      }
      forget(event);
    },
    onLostPointerCapture: (event: PointerEvent) => {
      // The browser took the pointer away before it was let go.
      if (isHealingRef.current) retouch({ _tag: "cancel" });
      forget(event);
    },
  };
}

/** The photo, to look at as a whole or up close. */
export function ZoomablePhoto({
  fileItem,
  bitmap,
  onDoubleClick,
}: ZoomablePhotoProps) {
  const t = useWords();
  const stageRef = useStage();
  const zoom = useAtomSet(zoomActionAtom);
  const isClose = useAtomValue(closeUpAtom) !== null;
  const pointers = usePointers(isClose);
  const isPainting = useAtomValue(isPaintingAtom);
  const isRetouching = useAtomValue(isRetouchingAtom);
  const brush = useAtomValue(brushAtom);
  const spot = useAtomValue(spotToolAtom);
  const isPicking = useAtomValue(isPickingAtom);
  const hasTool = isPainting || isRetouching;
  const cursor = hasTool
    ? "cursor-none"
    : isPicking
      ? "cursor-crosshair"
      : isClose
        ? "cursor-grab active:cursor-grabbing"
        : "";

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
        aria-label={t(isClose ? "photos.viewClose" : "photos.view")}
        tabIndex={isClose ? 0 : -1}
        className={`relative flex h-full w-full touch-none items-center justify-center ${isClose ? "overflow-hidden" : ""} ${cursor}`}
        {...pointers}
        onKeyDown={onKeyDown}
        onDoubleClick={hasTool || isPicking ? undefined : onDoubleClick}
      >
        {isClose ? (
          <CloseUp fileItem={fileItem} bitmap={bitmap} />
        ) : (
          <PhotoCanvas
            bitmap={bitmap}
            label={fileItem.name}
            className="animate-fade-in max-h-full max-w-full object-contain"
          />
        )}
        <ColorPointer bitmap={bitmap} />
        {isPainting && <BrushRing size={brush.size} softness={brush.softness} />}
        {isRetouching && (
          <>
            <SpotMarks />
            <BrushRing size={spot.size} softness={SpotSoftness} />
          </>
        )}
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
        label={fileItem.name}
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
