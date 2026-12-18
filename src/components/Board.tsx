"use client";

import { memo, type AnimationEvent, type CSSProperties, type MouseEvent, type Ref } from "react";
import { DIGITS, digitBit } from "@/engine/combinations";
import type { BlockCell, Puzzle } from "@/engine/types";
import { inkToken, strokePath, type InkColor, type InkStroke } from "@/game/ink";
import { ERASER_RADIUS } from "@/game/state";
import styles from "./Board.module.css";
import { Petal } from "./Petal";

interface Props {
  puzzle: Puzzle;
  label: string;
  /** Entered digit per cell, 0 for empty. */
  values?: readonly number[];
  /** Pencil marks per cell as digit sets. */
  notes?: readonly number[];
  /** Cells whose digit came from the app; they are set in the printed face and keep a petal. */
  hints?: readonly boolean[];
  /** Handwritten notes on top of the board. */
  ink?: readonly InkStroke[];
  /** Colour of the stroke being drawn. */
  inkColor?: InkColor;
  selected?: number;
  /** Further selected cells. */
  extra?: ReadonlySet<number>;
  /** Cells sharing a run with the selected cell. */
  highlighted?: ReadonlySet<number>;
  /** Cells to mark as wrong. */
  wrong?: ReadonlySet<number>;
  /** Runs whose sums step back because they are filled in correctly. */
  completedRuns?: ReadonlySet<number>;
  /** Runs that are full but do not add up to their sum: the sum gets a red stroke. */
  wrongSums?: ReadonlySet<number>;
  /** Per cell, the digits its row and column already hold: pencil marks for these are struck through. */
  taken?: readonly number[];
  /** Cells that just got their digit: only these animate. */
  fresh?: ReadonlySet<number>;
  /** Cells that just lost their digit. */
  gone?: ReadonlySet<number>;
  /** A check was asked for: a wash passes, then the wrong cells get their stroke. */
  checked?: boolean;
  /** Every cell is filled, but the puzzle is not solved: a cloud passes. */
  fullButWrong?: boolean;
  solved?: boolean;
  /** Makes white cells selectable. */
  onSelect?: (cell: number) => void;
  /** Called with a run id when its sum is tapped. */
  onSelectRun?: (run: number) => void;
  cellLabel?: (row: number, column: number, value: number) => string;
  /** The element that is moved and scaled when the board is zoomed. */
  frameRef?: Ref<HTMLDivElement>;
  /**
   * The dark plate under the sheet. It is moved and scaled like the frame, but
   * is a layer of its own, so the scene can lie between the two.
   */
  plateRef?: Ref<HTMLDivElement>;
  /** Path of the stroke being drawn; it is updated directly, without rendering. */
  liveStrokeRef?: Ref<SVGPathElement>;
  /** Ring that shows how much the eraser takes; it is moved directly, like the live stroke. */
  eraserRef?: Ref<SVGCircleElement>;
}

const classes = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(" ");

interface InkLayerProps extends Pick<Props, "ink" | "inkColor" | "liveStrokeRef" | "eraserRef"> {
  width: number;
  height: number;
}

const penStyle = (color: InkColor | undefined) => (color ? { stroke: inkToken(color) } : undefined);

/** Memoised, because the strokes rarely change while the board renders every second. */
const InkLayer = memo(function InkLayer({ ink, inkColor, liveStrokeRef, eraserRef, width, height }: InkLayerProps) {
  return (
    <svg className={styles.ink} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
      {ink?.map((stroke, index) => (
        <path key={index} d={strokePath(stroke.points)} style={penStyle(stroke.color)} />
      ))}
      {liveStrokeRef && <path ref={liveStrokeRef} style={penStyle(inkColor)} />}
      {eraserRef && <circle ref={eraserRef} className={styles.eraser} r={ERASER_RADIUS} />}
    </svg>
  );
});

/** Once the ink has soaked in, the mask it needed is taken off the board again. */
const settle = (event: AnimationEvent<HTMLDivElement>) => {
  if (event.target === event.currentTarget && event.pseudoElement === "") event.currentTarget.dataset.settled = "true";
};

export function Board(props: Props) {
  const { puzzle, label, values, notes, hints, ink, inkColor, selected = -1, extra, highlighted, wrong, completedRuns } = props;
  const { wrongSums, taken, fresh, gone, checked, fullButWrong, solved, onSelect, onSelectRun, cellLabel } = props;
  const { frameRef, plateRef, liveStrokeRef, eraserRef } = props;
  const WhiteCell = onSelect ? "button" : "div";
  // Exactly one cell is reachable with Tab: the selected one, or the first if none is selected.
  const tabStop = puzzle.cells[selected] ? selected : puzzle.cells.findIndex((cell) => cell.kind === "white");
  const column = (index: number) => index % puzzle.width;
  const row = (index: number) => Math.floor(index / puzzle.width);

  /** A clue cell holds up to two sums; the half that was hit decides which run is meant. */
  const pickRun = (event: MouseEvent, cell: BlockCell) => {
    const box = event.currentTarget.getBoundingClientRect();
    const hitUpperRight = (event.clientX - box.left) / box.width > (event.clientY - box.top) / box.height;
    const run = hitUpperRight ? (cell.across ?? cell.down) : (cell.down ?? cell.across);
    if (run !== undefined) onSelectRun?.(run);
  };

  const sum = (runId: number | undefined, className: string | undefined) =>
    runId !== undefined && (
      <span className={classes(className, completedRuns?.has(runId) && styles.completed, wrongSums?.has(runId) && styles.mismatch)}>
        {puzzle.runs[runId]?.sum}
      </span>
    );

  return (
    <div
      className={classes(styles.leaf, plateRef != null && styles.live)}
      style={{ "--cols": puzzle.width, "--rows": puzzle.height } as CSSProperties}
    >
      {plateRef && <div ref={plateRef} className={styles.plate} />}
      <div ref={frameRef} className={styles.frame} data-cloud={fullButWrong || undefined}>
        <div
          className={styles.board}
          role="group"
          aria-label={label}
          data-checked={checked || undefined}
          data-solved={solved || undefined}
          onAnimationEnd={settle}
        >
          {puzzle.cells.map((cell, index) => {
            if (cell.kind === "block") {
              const isTappable = onSelectRun && (cell.across !== undefined || cell.down !== undefined);
              return (
                <div
                  key={index}
                  className={classes(
                    styles.cell,
                    styles.block,
                    (cell.across !== undefined || cell.down !== undefined) && styles.clue,
                    isTappable && styles.tappable,
                  )}
                  {...(isTappable && { "data-clue": index, onClick: (event: MouseEvent) => pickRun(event, cell) })}
                >
                  {sum(cell.across, styles.across)}
                  {sum(cell.down, styles.down)}
                </div>
              );
            }

            const value = values?.[index] ?? 0;
            const marks = notes?.[index] ?? 0;
            const isSelected = index === selected || extra?.has(index);
            const isLit = isSelected || highlighted?.has(index);
            const isHint = value !== 0 && hints?.[index];
            // Light spreads from the selected cell, strokes of a check go column by column.
            const timing = {
              ...(isLit && { "--d": Math.abs(column(index) - column(selected)) + Math.abs(row(index) - row(selected)) }),
              ...(wrong?.has(index) && { "--x": column(index) }),
            } as CSSProperties;
            return (
              <WhiteCell
                key={index}
                className={classes(
                  styles.cell,
                  isSelected ? styles.selected : isLit && styles.highlighted,
                  wrong?.has(index) && styles.wrong,
                  fresh?.has(index) && styles.fresh,
                )}
                style={timing}
                {...(onSelect && {
                  type: "button" as const,
                  "data-cell": index,
                  tabIndex: index === tabStop ? 0 : -1,
                  "aria-pressed": isSelected,
                  "aria-label": cellLabel?.(row(index), column(index), value),
                  onClick: () => onSelect(index),
                })}
              >
                {value !== 0 ? (
                  <>
                    {/* The key restarts the landing animation whenever the digit changes. */}
                    <span key={value} className={classes(styles.digit, isHint && styles.hint)}>
                      {value}
                    </span>
                    {isHint && <Petal className={styles.petal} />}
                  </>
                ) : (
                  <>
                    {gone?.has(index) && <span className={styles.drop} />}
                    {marks !== 0 && (
                      <span className={styles.notes} aria-hidden="true">
                        {DIGITS.map((digit) => (
                          <span key={digit} className={(taken?.[index] ?? 0) & digitBit(digit) ? styles.taken : undefined}>
                            {marks & digitBit(digit) ? digit : ""}
                          </span>
                        ))}
                      </span>
                    )}
                  </>
                )}
              </WhiteCell>
            );
          })}
        </div>
        {(ink || liveStrokeRef) && (
          <InkLayer
            ink={ink}
            inkColor={inkColor}
            liveStrokeRef={liveStrokeRef}
            eraserRef={eraserRef}
            width={puzzle.width}
            height={puzzle.height}
          />
        )}
      </div>
    </div>
  );
}
