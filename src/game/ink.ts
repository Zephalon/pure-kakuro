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

/** A part of a segment as the share of its length where it starts and ends, both from 0 to 1. */
type Span = [from: number, to: number];

const WHOLE: Span = [0, 1];

/** The parts of the segment from a to b that lie outside the circle around c. */
function outside(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, radius: number): Span[] {
  const dx = bx - ax;
  const dy = by - ay;
  const fx = ax - cx;
  const fy = ay - cy;
  const a = dx * dx + dy * dy;
  const c = fx * fx + fy * fy - radius * radius;
  // A segment without length is a dot: it is either inside or not.
  if (a === 0) return c <= 0 ? [] : [WHOLE];
  const b = 2 * (fx * dx + fy * dy);
  const discriminant = b * b - 4 * a * c;
  if (discriminant <= 0) return [WHOLE];
  // The line enters the circle at `enter` and leaves it at `leave`, measured along the segment.
  const root = Math.sqrt(discriminant);
  const enter = (-b - root) / (2 * a);
  const leave = (-b + root) / (2 * a);
  const spans: Span[] = [];
  if (enter > 0) spans.push([0, Math.min(1, enter)]);
  if (leave < 1) spans.push([Math.max(0, leave), 1]);
  return spans;
}

/**
 * Rubs a circle out of a stroke: what lies inside goes, the rest stays, split
 * where the eraser crossed it. Returns null if the eraser does not touch it.
 */
export function rubOut(stroke: Stroke, x: number, y: number, radius: number): Stroke[] | null {
  const count = stroke.length / 2;
  const pointAt = (index: number) => [stroke[index * 2]!, stroke[index * 2 + 1]!] as const;
  if (count === 1) {
    const [px, py] = pointAt(0);
    return Math.hypot(px - x, py - y) <= radius ? [] : null;
  }

  const pieces: Stroke[] = [];
  let piece: Stroke = [];
  let touched = false;
  const close = () => {
    if (piece.length >= 4) pieces.push(piece);
    piece = [];
  };

  for (let index = 0; index + 1 < count; index++) {
    const [ax, ay] = pointAt(index);
    const [bx, by] = pointAt(index + 1);
    const spans = outside(ax, ay, bx, by, x, y, radius);
    const isWhole = spans.length === 1 && spans[0]![0] === 0 && spans[0]![1] === 1;
    if (!isWhole) touched = true;
    for (const [from, to] of spans) {
      // A span that starts inside the segment starts a new piece; one that starts at its beginning goes on from there.
      if (from > 0) close();
      if (piece.length === 0) piece.push(round(ax + from * (bx - ax)), round(ay + from * (by - ay)));
      piece.push(round(ax + to * (bx - ax)), round(ay + to * (by - ay)));
      if (to < 1) close();
    }
    if (spans.length === 0) close();
  }
  close();
  return touched ? pieces : null;
}

/**
 * Rubs the eraser over the ink at one place. Strokes it crosses lose only the
 * part under it. Returns the same list if it touches nothing.
 */
export function eraseAt(ink: InkStroke[], x: number, y: number, radius: number): InkStroke[] {
  let changed = false;
  const kept = ink.flatMap((stroke) => {
    const pieces = rubOut(stroke.points, x, y, radius);
    if (!pieces) return [stroke];
    changed = true;
    return pieces.map((points) => ({ color: stroke.color, points }));
  });
  return changed ? kept : ink;
}

/** Positions from one place of the eraser to the next, close enough that a quick swipe leaves no gaps. */
export function eraserPath(fromX: number, fromY: number, toX: number, toY: number, radius: number): [number, number][] {
  const steps = Math.max(1, Math.ceil(Math.hypot(toX - fromX, toY - fromY) / (radius / 2)));
  return Array.from({ length: steps }, (_, index) => {
    const share = (index + 1) / steps;
    return [fromX + share * (toX - fromX), fromY + share * (toY - fromY)];
  });
}
