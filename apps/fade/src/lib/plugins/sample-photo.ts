import type { FileItem } from "../photos/fs";
import { Effect } from "effect";

/**
 * A picture to show plugins on while no photo is open. It is drawn here: it has
 * bright and dark parts, all hues, and edges, so that each of them shows.
 */

const Width = 1200;
const Height = 900;
const Quality = 0.92;

const Sky = ["#24406e", "#7f8fb8", "#f0b892", "#ffe0ad"];
const Hills = [
  { top: 0.6, high: 60, color: "#76809c" },
  { top: 0.7, high: 45, color: "#4c5f74" },
  { top: 0.82, high: 35, color: "#26423d" },
];
const Boats = [
  { x: 0.2, y: 0.8, color: "#d8432f" },
  { x: 0.42, y: 0.86, color: "#f2c230" },
  { x: 0.72, y: 0.83, color: "#2f8f74" },
];

function paint(context: OffscreenCanvasRenderingContext2D): void {
  const sky = context.createLinearGradient(0, 0, 0, Height * 0.7);
  for (const [index, color] of Sky.entries()) {
    sky.addColorStop(index / (Sky.length - 1), color);
  }
  context.fillStyle = sky;
  context.fillRect(0, 0, Width, Height);

  context.fillStyle = "#fff6dc";
  context.beginPath();
  context.arc(Width * 0.66, Height * 0.42, 62, 0, 2 * Math.PI);
  context.fill();

  for (const [index, { top, high, color }] of Hills.entries()) {
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(0, Height);
    for (let x = 0; x <= Width; x += 8) {
      const wave = Math.sin(x / (150 - 30 * index) + 2 * index);
      const small = Math.sin(x / 47 + index) / 3;
      context.lineTo(x, Height * top - high * (wave + small));
    }
    context.lineTo(Width, Height);
    context.fill();
  }

  for (const { x, y, color } of Boats) {
    const [left, sea] = [Width * x, Height * y];
    context.fillStyle = "#f7f1e3";
    context.beginPath();
    context.moveTo(left + 50, sea - 130);
    context.lineTo(left + 110, sea - 12);
    context.lineTo(left + 50, sea - 12);
    context.fill();
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(left, sea);
    context.lineTo(left + 130, sea);
    context.lineTo(left + 105, sea + 34);
    context.lineTo(left + 22, sea + 34);
    context.fill();
  }
}

const name = "sample.jpg";
const mimeType = "image/jpeg";

const draw = Effect.promise(async () => {
  const canvas = new OffscreenCanvas(Width, Height);
  const context = canvas.getContext("2d");
  if (context) paint(context);
  const blob = await canvas.convertToBlob({ type: mimeType, quality: Quality });
  return new File([blob], name, { type: mimeType });
});

export const samplePhoto: FileItem = {
  ...{ id: "sample", key: "sample", isKeyFixed: true, name, mimeType },
  ...{ size: 0, modifiedAt: 0, read: draw, sidecars: [] },
};
