"use client";

import { useCallback, useEffect, useRef, useState, type MouseEvent, type PointerEvent, type RefObject, type UIEvent } from "react";
import { addPoint, eraserPath, strokePath, type InkTool, type Stroke } from "@/game/ink";
import { ERASER_RADIUS } from "@/game/state";
import { buzz, LONG_PRESS_MS } from "./gestures";

/** Where the board sits relative to its fitted place, and how much it is enlarged. */
interface View {
  x: number;
  y: number;
  scale: number;
}

const HOME: View = { x: 0, y: 0, scale: 1 };
const isHome = (view: View) => view.x === 0 && view.y === 0 && view.scale === 1;
const MAX_SCALE = 4;
/** Factor of one press on a zoom button. */
const ZOOM_STEP = 1.5;
/** A pointer that moves further than this is dragging, not tapping. */
const DRAG_TOLERANCE_PX = 8;
/** Pixels per line for mice that report wheel movement in lines. */
const WHEEL_LINE_PX = 16;
/** Zoom per wheel pixel with Ctrl held; one notch of a mouse wheel is capped so it does not leap. */
const WHEEL_ZOOM = 0.01;
const WHEEL_ZOOM_MAX_PX = 40;
/** The wheel reports no end, so a pause this long counts as one. */
const WHEEL_IDLE_MS = 160;
/** How much of the board's movement the water below it follows. Less than all of it reads as depth. */
const DEPTH = 0.35;

type Gesture =
  | { kind: "idle" }
  /** Pressed, but not yet clear whether this becomes a tap, a drag or a long press. */
  | { kind: "pending"; x: number; y: number; timer?: number }
  | { kind: "pan"; x: number; y: number }
  /** Dragging across cells adds them to the selection. */
  | { kind: "select"; from: number }
  | { kind: "draw"; stroke: Stroke }
  /** Where the eraser was last, so that the way to the next place is rubbed out too. */
  | { kind: "erase"; x: number; y: number }
  | { kind: "pinch"; distance: number; x: number; y: number; view: View }
  /** Over, but fingers are still down; nothing more happens until they lift. */
  | { kind: "spent" };

const IDLE: Gesture = { kind: "idle" };

interface Options {
  cols: number;
  rows: number;
  /** The view returns to the fitted board whenever this changes, e.g. for a new puzzle. */
  resetKey: unknown;
  /** Cell that is kept clear of the controls, or a negative number for none. */
  selected: number;
  /** With a tool the pointer draws instead of selecting and moving. */
  tool: InkTool | null;
  /** The controls lying over the lower edge of the board. */
  bottomRef: RefObject<HTMLElement | null>;
  onSelect: (cell: number) => void;
  onExtend: (cell: number) => void;
  /** Called for a tap beside the cells; `water` is where it hit the stage, if it missed the sheet too. */
  onDeselect: (water?: { x: number; y: number }) => void;
  onStroke: (stroke: Stroke) => void;
  /** Called with a position in cells while the eraser moves. `starts` marks the first one of a gesture. */
  onErase: (x: number, y: number, starts?: boolean) => void;
}

const cellAt = (target: Element | null): number | null => {
  const element = target?.closest<HTMLElement>("[data-cell]");
  return element ? Number(element.dataset.cell) : null;
};

/** Sizes in viewport pixels: the fitted board and the area that is clear of bar and controls. */
function readSizes(viewport: HTMLElement | null, frame: HTMLElement | null, bottom: HTMLElement | null) {
  if (!viewport || !frame) return null;
  const box = viewport.getBoundingClientRect();
  const style = getComputedStyle(viewport);
  const edge = parseFloat(style.paddingLeft);
  const right = parseFloat(style.paddingRight);
  // On wide screens the controls stand beside the sheet instead of over its lower edge.
  const coveredBelow = right > edge ? parseFloat(style.paddingBottom) : Math.max(edge, bottom?.offsetHeight ?? 0);
  return {
    originX: box.left,
    originY: box.top,
    left: frame.offsetLeft,
    top: frame.offsetTop,
    width: frame.offsetWidth,
    height: frame.offsetHeight,
    clear: {
      left: edge,
      right: viewport.clientWidth - right,
      top: parseFloat(style.paddingTop),
      bottom: viewport.clientHeight - coveredBelow,
    },
  };
}

/**
 * Makes the board the centre of the screen: it can be moved with one finger
 * (or the wheel), enlarged with two (or Ctrl + wheel), tapped to select and,
 * with a tool, drawn on. The view is applied to the layers directly, so moving
 * the board does not render anything.
 */
export function useBoardView(options: Options) {
  const { cols, rows, resetKey, selected, tool, bottomRef, onSelect, onExtend, onDeselect, onStroke, onErase } = options;
  const viewportRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  /** The dark plate under the sheet; it moves exactly like the frame. */
  const plateRef = useRef<HTMLDivElement>(null);
  /** The water under the sheet; it follows the board only partly. */
  const depthRef = useRef<HTMLDivElement>(null);
  const liveStrokeRef = useRef<SVGPathElement>(null);
  const eraserRef = useRef<SVGCircleElement>(null);
  const view = useRef(HOME);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<Gesture>(IDLE);
  /** Set when a gesture was more than a tap, so the click that follows it is ignored. */
  const suppressClick = useRef(false);
  const [transformed, setTransformed] = useState(false);
  /** Layout sizes stay valid while only transforms change; they are measured again after a resize. */
  const sizesCache = useRef<ReturnType<typeof readSizes>>(null);
  /** The view waiting for the next frame, so a burst of pointer events is drawn once. */
  const pending = useRef<{ view: View; animated: boolean } | null>(null);
  const frameRequest = useRef(0);
  const wheelIdle = useRef<number | undefined>(undefined);

  const measure = useCallback(() => {
    sizesCache.current ??= readSizes(viewportRef.current, frameRef.current, bottomRef.current);
    return sizesCache.current;
  }, [bottomRef]);

  /** Writes a view to the layers. While a gesture runs they are kept on the GPU and may sit between pixels. */
  const paint = useCallback((next: View, animated: boolean) => {
    const frame = frameRef.current;
    if (!frame) return;
    const home = isHome(next);
    const moving = frame.dataset.moving === "true";
    const px = (value: number) => (moving ? value : Math.round(value));
    const transform = home ? "" : `translate(${px(next.x)}px, ${px(next.y)}px) scale(${next.scale})`;
    for (const layer of [frame, plateRef.current]) {
      if (!layer) continue;
      layer.dataset.animated = String(animated);
      layer.style.transform = transform;
    }
    if (depthRef.current) {
      // The board grows from its top left corner, so its centre moves by half of what it gains.
      const grown = (next.scale - 1) / 2;
      const follow = (shift: number, size: number) => Math.round((shift + grown * size) * DEPTH);
      depthRef.current.style.transform = home
        ? ""
        : `translate(${follow(next.x, frame.offsetWidth)}px, ${follow(next.y, frame.offsetHeight)}px)`;
    }
  }, []);

  /** Takes a view at once and draws it with the next frame; several calls within one frame cost one paint. */
  const schedule = useCallback(
    (next: View, animated = false) => {
      view.current = next;
      pending.current = { view: next, animated };
      if (frameRequest.current) return;
      frameRequest.current = requestAnimationFrame(() => {
        frameRequest.current = 0;
        if (pending.current) paint(pending.current.view, pending.current.animated);
        pending.current = null;
      });
    },
    [paint],
  );

  const show = useCallback(
    (next: View, animated = false) => {
      schedule(next, animated);
      setTransformed(!isHome(next));
    },
    [schedule],
  );

  /**
   * Marks the layers as moving: the browser then scales the picture it has
   * instead of drawing the board anew for every step. Afterwards it is drawn
   * once more, sharp, at the size it ended with.
   */
  const setMoving = useCallback(
    (moving: boolean) => {
      const layers = [frameRef.current, plateRef.current];
      if (layers.every((layer) => (layer?.dataset.moving === "true") === moving)) return;
      for (const layer of layers) if (layer) layer.dataset.moving = String(moving);
      if (!moving) schedule(view.current);
    },
    [schedule],
  );

  /**
   * Keeps the board reachable: one that is larger than the clear area cannot
   * be pulled away from its edges, a smaller one cannot leave it.
   */
  const clamp = useCallback(
    (next: View): View => {
      const sizes = measure();
      if (!sizes) return next;
      const scale = Math.min(MAX_SCALE, Math.max(1, next.scale));
      const within = (value: number, home: number, size: number, start: number, end: number) => {
        const atStart = start - home;
        const atEnd = end - size - home;
        return Math.min(Math.max(value, Math.min(atStart, atEnd)), Math.max(atStart, atEnd));
      };
      const { clear } = sizes;
      return {
        scale,
        x: within(next.x, sizes.left, sizes.width * scale, clear.left, clear.right),
        y: within(next.y, sizes.top, sizes.height * scale, clear.top, clear.bottom),
      };
    },
    [measure],
  );

  /** Scales `from` so that the board point under (fromX, fromY) ends up under (toX, toY). */
  const zoom = useCallback(
    (from: View, scale: number, fromX: number, fromY: number, toX = fromX, toY = fromY, animated = false) => {
      const sizes = measure();
      if (!sizes) return;
      const next = Math.min(MAX_SCALE, Math.max(1, scale));
      const ratio = next / from.scale;
      const homeX = sizes.originX + sizes.left;
      const homeY = sizes.originY + sizes.top;
      show(
        clamp({
          scale: next,
          x: toX - homeX - (fromX - homeX - from.x) * ratio,
          y: toY - homeY - (fromY - homeY - from.y) * ratio,
        }),
        animated,
      );
    },
    [measure, clamp, show],
  );

  const panBy = useCallback(
    (dx: number, dy: number) => show(clamp({ ...view.current, x: view.current.x + dx, y: view.current.y + dy })),
    [clamp, show],
  );

  const reset = useCallback(() => show(HOME, true), [show]);

  /** One step in or out around the middle of the clear area. Zooming all the way out fits the board again. */
  const zoomBy = useCallback(
    (direction: 1 | -1) => {
      const sizes = measure();
      if (!sizes) return;
      const scale = view.current.scale * ZOOM_STEP ** direction;
      if (scale <= 1) return reset();
      const x = sizes.originX + (sizes.clear.left + sizes.clear.right) / 2;
      const y = sizes.originY + (sizes.clear.top + sizes.clear.bottom) / 2;
      zoom(view.current, scale, x, y, x, y, true);
    },
    [measure, zoom, reset],
  );

  /** Moves the board just far enough that a cell is not hidden by the bar or the controls. */
  const reveal = useCallback(
    (cell: number) => {
      const sizes = measure();
      if (!sizes || cell < 0) return;
      const current = view.current;
      const width = (sizes.width / cols) * current.scale;
      const height = (sizes.height / rows) * current.scale;
      const shift = (start: number, size: number, low: number, high: number) =>
        start < low ? low - start : start + size > high ? Math.max(high - start - size, low - start) : 0;
      const { clear } = sizes;
      const dx = shift(sizes.left + current.x + (cell % cols) * width, width, clear.left, clear.right);
      const dy = shift(sizes.top + current.y + Math.floor(cell / cols) * height, height, clear.top, clear.bottom);
      if (dx !== 0 || dy !== 0) show({ ...current, x: current.x + dx, y: current.y + dy }, true);
    },
    [measure, show, cols, rows],
  );

  // A new puzzle is a new board: measured afresh and shown whole.
  const [shownKey, setShownKey] = useState(resetKey);
  if (shownKey !== resetKey) {
    setShownKey(resetKey);
    setTransformed(false);
  }
  useEffect(() => {
    sizesCache.current = null;
    schedule(HOME);
  }, [resetKey, schedule]);

  useEffect(() => () => cancelAnimationFrame(frameRequest.current), []);

  // The observer reports once when it starts, and again whenever the screen or the controls change size.
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      sizesCache.current = null;
      reveal(selected);
    });
    for (const element of [viewportRef.current, bottomRef.current]) if (element) observer.observe(element);
    return () => observer.disconnect();
  }, [reveal, selected, bottomRef]);

  // React listens to the wheel passively; holding the page still needs a listener of our own.
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      setMoving(true);
      window.clearTimeout(wheelIdle.current);
      wheelIdle.current = window.setTimeout(() => setMoving(false), WHEEL_IDLE_MS);
      const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? WHEEL_LINE_PX : 1;
      // Pinching on a trackpad arrives as a wheel with Ctrl held.
      if (event.ctrlKey || event.metaKey) {
        const delta = Math.max(-WHEEL_ZOOM_MAX_PX, Math.min(WHEEL_ZOOM_MAX_PX, event.deltaY * unit));
        zoom(view.current, view.current.scale * Math.exp(-delta * WHEEL_ZOOM), event.clientX, event.clientY);
      } else {
        panBy(-event.deltaX * unit, -event.deltaY * unit);
      }
    };
    viewport.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      viewport.removeEventListener("wheel", onWheel);
      window.clearTimeout(wheelIdle.current);
    };
  }, [zoom, panBy, setMoving]);

  /** Client position in cells, the unit handwritten notes are stored in. */
  const inCells = (event: PointerEvent): [number, number] => {
    const box = frameRef.current!.getBoundingClientRect();
    return [((event.clientX - box.left) / box.width) * cols, ((event.clientY - box.top) / box.height) * rows];
  };

  /**
   * Puts the eraser's ring under the pointer. A mouse shows it while hovering;
   * under a finger it cannot be seen, so after lifting it stays a moment and fades.
   */
  const showEraser = (event: PointerEvent, state: "hover" | "down" | "fade") => {
    const ring = eraserRef.current;
    if (!ring || !frameRef.current) return;
    const [x, y] = inCells(event);
    ring.setAttribute("cx", String(x));
    ring.setAttribute("cy", String(y));
    ring.dataset.on = state;
  };
  const hideEraser = () => eraserRef.current?.removeAttribute("data-on");

  /** Rubs out from where the eraser was to where it is now. */
  const rubTo = (from: { x: number; y: number }, event: PointerEvent) => {
    const [x, y] = inCells(event);
    for (const [px, py] of eraserPath(from.x, from.y, x, y, ERASER_RADIUS)) onErase(px, py);
    return { x, y };
  };

  // Whoever puts the eraser down takes its ring along.
  useEffect(() => {
    if (tool !== "eraser") hideEraser();
  }, [tool]);

  const drawTo = (stroke: Stroke, event: PointerEvent) => {
    if (addPoint(stroke, ...inCells(event))) liveStrokeRef.current?.setAttribute("d", strokePath(stroke));
  };

  /** Ends the current gesture. A stroke that was interrupted by a second finger is dropped. */
  const finish = (next: Gesture, keepStroke = false) => {
    const current = gesture.current;
    if (current.kind === "pending") window.clearTimeout(current.timer);
    if (current.kind === "draw") {
      liveStrokeRef.current?.setAttribute("d", "");
      if (keepStroke) onStroke(current.stroke);
    }
    gesture.current = next;
    setMoving(next.kind === "pan" || next.kind === "pinch");
  };

  const pinchState = () => {
    const [a, b] = [...pointers.current.values()];
    if (!a || !b) return null;
    return { distance: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  };

  /** Starts zooming from where the board is now, with the two fingers that are down. */
  const startPinch = (): Gesture => {
    const pinch = pinchState();
    return pinch ? { kind: "pinch", ...pinch, view: view.current } : { kind: "spent" };
  };

  const handlers = {
    onPointerDown(event: PointerEvent) {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      suppressClick.current = false;
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });

      if (pointers.current.size > 1) {
        // A second finger always means zooming, whatever the first one was doing.
        suppressClick.current = true;
        finish(pointers.current.size === 2 ? startPinch() : { kind: "spent" });
        return;
      }
      // A new gesture measures afresh, in case something moved without a resize.
      sizesCache.current = null;

      if (tool) {
        event.currentTarget.setPointerCapture(event.pointerId);
        suppressClick.current = true;
        if (tool === "pen") {
          const stroke: Stroke = [];
          finish({ kind: "draw", stroke });
          drawTo(stroke, event);
        } else {
          const [x, y] = inCells(event);
          finish({ kind: "erase", x, y });
          showEraser(event, "down");
          onErase(x, y, true);
        }
        return;
      }

      const cell = cellAt(event.target as Element);
      if (event.pointerType === "mouse" && cell !== null) {
        // A mouse is precise enough to select on press and to drag across cells right away.
        onSelect(cell);
        finish({ kind: "select", from: cell });
        return;
      }

      // A finger moves the board when it drags; to drag a selection it has to rest first.
      const timer =
        cell === null
          ? undefined
          : window.setTimeout(() => {
              suppressClick.current = true;
              onSelect(cell);
              gesture.current = { kind: "select", from: cell };
              buzz();
            }, LONG_PRESS_MS);
      finish({ kind: "pending", x: event.clientX, y: event.clientY, timer });
    },

    onPointerMove(event: PointerEvent) {
      const pointer = pointers.current.get(event.pointerId);
      if (tool === "eraser" && (pointer || event.pointerType === "mouse")) {
        showEraser(event, gesture.current.kind === "erase" ? "down" : "hover");
      }
      if (!pointer) return;
      const previous = { ...pointer };
      pointer.x = event.clientX;
      pointer.y = event.clientY;

      let current = gesture.current;
      if (current.kind === "pending" && Math.hypot(event.clientX - current.x, event.clientY - current.y) > DRAG_TOLERANCE_PX) {
        event.currentTarget.setPointerCapture(event.pointerId);
        suppressClick.current = true;
        // The board catches up with the finger from where it was pressed, so the first pixels are not lost.
        previous.x = current.x;
        previous.y = current.y;
        current = { kind: "pan", x: current.x, y: current.y };
        finish(current);
      }

      switch (current.kind) {
        case "pan":
          panBy(event.clientX - previous.x, event.clientY - previous.y);
          break;
        case "pinch": {
          const pinch = pinchState();
          if (pinch) zoom(current.view, (current.view.scale * pinch.distance) / current.distance, current.x, current.y, pinch.x, pinch.y);
          break;
        }
        case "select": {
          if (event.pointerType === "mouse" && event.buttons === 0) return finish(IDLE); // released outside the board
          const cell = cellAt(document.elementFromPoint(event.clientX, event.clientY));
          if (cell === null || cell === current.from) break;
          suppressClick.current = true;
          onExtend(cell);
          break;
        }
        case "draw":
          drawTo(current.stroke, event);
          break;
        case "erase":
          gesture.current = { kind: "erase", ...rubTo(current, event) };
          break;
      }
    },

    onPointerUp(event: PointerEvent) {
      pointers.current.delete(event.pointerId);
      // A mouse stays where it is and keeps its ring; a lifted finger leaves it behind to fade.
      if (tool === "eraser" && event.type === "pointerup") showEraser(event, event.pointerType === "mouse" ? "hover" : "fade");
      else if (tool === "eraser") hideEraser();
      const [rest] = [...pointers.current.values()];
      const wasMoving = gesture.current.kind === "pinch" || gesture.current.kind === "pan";
      // After zooming, the finger that stays down goes on moving the board; a third finger leaving resumes the pinch.
      const next: Gesture =
        pointers.current.size === 0
          ? IDLE
          : pointers.current.size === 2
            ? startPinch()
            : rest && pointers.current.size === 1 && wasMoving
              ? { kind: "pan", x: rest.x, y: rest.y }
              : { kind: "spent" };
      finish(next, event.type === "pointerup");
    },

    onPointerLeave(event: PointerEvent) {
      if (event.pointerType === "mouse") hideEraser();
    },

    // After a drag or a stroke the browser still reports a click; only a real tap may act.
    onClickCapture(event: MouseEvent) {
      const isKeyboard = event.detail === 0;
      if (suppressClick.current && !isKeyboard) event.stopPropagation();
      suppressClick.current = false;
    },

    /** A tap beside the cells puts the selection away, and with it the controls. */
    onClick(event: MouseEvent) {
      const target = event.target as Element;
      if (target.closest("[data-cell], [data-clue]")) return;
      const box = event.currentTarget.getBoundingClientRect();
      onDeselect(frameRef.current?.contains(target) ? undefined : { x: event.clientX - box.left, y: event.clientY - box.top });
    },

    // Focusing a cell must not scroll the board out of its place; moving it is our job.
    onScroll(event: UIEvent) {
      event.currentTarget.scrollTo(0, 0);
      reveal(selected);
    },
  };

  return {
    viewportRef,
    frameRef,
    plateRef,
    depthRef,
    liveStrokeRef,
    eraserRef,
    handlers: { ...handlers, onPointerCancel: handlers.onPointerUp },
    /** Whether the board is moved or enlarged, i.e. whether there is something to reset. */
    transformed,
    zoomBy,
    reset,
  };
}
