/**
 * Handwritten notes: free strokes on top of the board. Coordinates are in
 * cells, so a stroke stays in place whatever size the board is shown at.
 */

/** One stroke as a flat list of points: x0, y0, x1, y1, … */
export type Stroke = number[];

/**
 * Pen colours, each named after its token in globals.css. Red and blossom are
 * left out on purpose: they belong to corrections and to the selection.
 */
export const INK_COLORS = ["ai", "moegi", "yamabuki", "fuji"] as const;
export type InkColor = (typeof INK_COLORS)[number];
export const DEFAULT_INK: InkColor = "ai";

/** Each pen colour is the design token of the same name. */
export const inkToken = (color: InkColor) => `var(--${color})`;

/** A stroke as it lies on the board, with the colour it was drawn in. */
export interface InkStroke {
  color: InkColor;
  points: Stroke;
}

export type InkTool = "pen" | "eraser";

/** Points closer together than this (in cells) are merged while drawing. */
const MIN_POINT_DISTANCE = 0.02;

/** A hundredth of a cell is finer than a finger and keeps saves small. */
const round = (value: number) => Math.round(value * 100) / 100;

/** Adds a point to a stroke that is being drawn. Returns false if it was too close to the last one. */
export function addPoint(stroke: Stroke, x: number, y: number): boolean {
  const lastX = stroke.at(-2);
  const lastY = stroke.at(-1);
  if (lastX !== undefined && lastY !== undefined && Math.hypot(x - lastX, y - lastY) < MIN_POINT_DISTANCE) return false;
  stroke.push(round(x), round(y));
  return true;
}

/** SVG path data of a stroke. A single point becomes a dot. */
export function strokePath(stroke: Stroke): string {
  let path = "";
  for (let index = 0; index + 1 < stroke.length; index += 2) {
    path += `${index === 0 ? "M" : "L"}${stroke[index]} ${stroke[index + 1]}`;
  }
  return stroke.length === 2 ? `${path}L${stroke[0]} ${stroke[1]}` : path;
}

function distanceToSegment(x: number, y: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  const along = lengthSquared === 0 ? 0 : Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / lengthSquared));
  return Math.hypot(x - ax - along * dx, y - ay - along * dy);
}

function touches(stroke: Stroke, x: number, y: number, radius: number): boolean {
  for (let index = 0; index + 1 < stroke.length; index += 2) {
    const ax = stroke[index]!;
    const ay = stroke[index + 1]!;
    if (distanceToSegment(x, y, ax, ay, stroke[index + 2] ?? ax, stroke[index + 3] ?? ay) <= radius) return true;
  }
  return false;
}

/** Removes every stroke the eraser touches. Returns the same list if it touches none. */
export function eraseAt(ink: InkStroke[], x: number, y: number, radius: number): InkStroke[] {
  const kept = ink.filter((stroke) => !touches(stroke.points, x, y, radius));
  return kept.length === ink.length ? ink : kept;
}
