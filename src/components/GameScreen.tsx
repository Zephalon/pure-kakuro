"use client";

import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { GenerateRequest } from "@/engine/generator";
import { PETALS_PER_PUZZLE, worth } from "@/engine/score";
import type { Puzzle } from "@/engine/types";
import { generateGame } from "@/game/generate";
import { DEFAULT_INK, type InkColor, type InkTool } from "@/game/ink";
import { creditFor, isRated, totalOf, type Ledger } from "@/game/ledger";
import {
  aidOf,
  completedRuns,
  fillRatio,
  isFull,
  mismatchedRuns,
  NO_CELL,
  runsOfCell,
  scoreOf,
  takenDigits,
  wrongCells,
  type GameAction,
  type GameState,
  type RequestedAid,
} from "@/game/state";
import { useGame } from "@/game/useGame";
import { useLedger } from "@/game/useLedger";
import { useI18n } from "@/i18n/I18nProvider";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { useServiceWorker } from "@/pwa/useServiceWorker";
import type { Settings } from "@/settings/settings";
import { useSettings } from "@/settings/useSettings";
import { AboutDialog } from "./AboutDialog";
import { Board } from "./Board";
import controls from "./controls.module.css";
import { Defs } from "./Defs";
import { FirstAidDialog } from "./FirstAidDialog";
import styles from "./GameScreen.module.css";
import { CombinationSlips, HelpBar } from "./HelpBar";
import { IconButton } from "./Icon";
import { InputPanel } from "./InputPanel";
import { Menu } from "./Menu";
import { NewGameDialog } from "./NewGameDialog";
import { PetalStorm } from "./PetalStorm";
import { PrintDialog } from "./PrintDialog";
import { DEFAULT_PRINT_OPTIONS, PrintSheet, type PrintOptions } from "./PrintSheet";
import { Scene, type Ripple } from "./Scene";
import { ScoreDialog } from "./ScoreDialog";
import { ScoreRules } from "./ScoreRules";
import { Seal } from "./Seal";
import { SettingsDialog } from "./SettingsDialog";
import { SketchPanel } from "./SketchPanel";
import { Tally } from "./Tally";
import { Twig } from "./Twig";
import { useBoardView } from "./useBoardView";
import { Wordmark } from "./Wordmark";

type Generation = "idle" | "busy" | "failed";
type Dialog = "menu" | "new-game" | "print" | "score" | "score-rules" | "settings" | "about" | "first-aid" | null;
/** How a sheet stands with the ledger: it earns points, its code was rated before, or nothing is counted. */
type Rating = "rated" | "repeat" | "none";

/** Rings on the water at the same time; older ones are dropped. */
const MAX_RIPPLES = 3;

function formatTime(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  const pad = (value: number) => String(value).padStart(2, "0");
  const hours = Math.floor(seconds / 3600);
  return `${hours > 0 ? `${hours}:` : ""}${pad(Math.floor(seconds / 60) % 60)}:${pad(seconds % 60)}`;
}

function ratingOf(game: GameState | null, scoring: boolean, ledger: Ledger): Rating {
  if (!game || !scoring) return "none";
  if (game.credited !== null) return "rated";
  if (isRated(ledger, game.code)) return "repeat";
  // Solved while the switch was off: this sheet stays without points.
  return game.solved ? "none" : "rated";
}

/** The app speaks up only when asked, when the grid is full, or when the puzzle is solved. */
function statusText(game: GameState, t: Dictionary, rating: Rating): string {
  if (game.solved) {
    const solved = t.statusSolved(scoreOf(game).aids);
    return rating === "rated" && game.credited !== null ? `${t.points(game.credited)}. ${solved}` : solved;
  }
  if (game.checked) return t.statusChecked(wrongCells(game).length);
  return isFull(game) ? t.statusFullButWrong : "";
}

/**
 * What the dock says about a solved sheet. A rated one leads with its points
 * and shows the sum behind them, unless nothing or everything was lost.
 */
function resultText(game: GameState, t: Dictionary, rating: Rating): { headline: string; detail: string } {
  const { aids } = scoreOf(game);
  if (rating !== "rated" || game.credited === null) {
    return { headline: t.solved, detail: `${t.solvedDetail(aids)}${rating === "repeat" ? ` · ${t.alreadyRated}` : ""}` };
  }
  const value = worth(game.puzzle, game.difficulty);
  const lost = value - game.credited;
  const sum = lost > 0 && game.credited > 0 ? ` · ${t.formatNumber(value)} − ${t.formatNumber(lost)}` : "";
  return { headline: t.points(game.credited), detail: game.solutionPrinted ? t.solutionPrinted : `${t.solvedWith(aids)}${sum}` };
}

const NO_CELLS: ReadonlySet<number> = new Set();

interface Changes {
  puzzle?: Puzzle;
  values?: readonly number[];
  solved: boolean;
  /** Cells that got a digit with the last change, and cells that lost theirs. */
  fresh: ReadonlySet<number>;
  gone: ReadonlySet<number>;
  /** The puzzle was solved on this screen, not loaded as solved. */
  solvedNow: boolean;
}

/**
 * What the last change did to the sheet, so that only this is animated. It is
 * derived while rendering, by comparing with the entries of the render before.
 */
function useChanges(game: GameState | null): Changes {
  const [seen, setSeen] = useState<Changes>(() => ({
    puzzle: game?.puzzle,
    values: game?.values,
    solved: game?.solved ?? false,
    fresh: NO_CELLS,
    gone: NO_CELLS,
    solvedNow: false,
  }));
  const solved = game?.solved ?? false;
  if (seen.values === game?.values && seen.solved === solved) return seen;

  const before = game?.puzzle === seen.puzzle ? seen.values : undefined;
  const cellsWhere = (test: (now: number, then: number) => boolean) =>
    new Set(game && before ? game.values.flatMap((now, cell) => (test(now, before[cell] ?? 0) ? [cell] : [])) : []);
  const next: Changes = {
    puzzle: game?.puzzle,
    values: game?.values,
    solved,
    fresh: cellsWhere((now, then) => now !== 0 && now !== then),
    gone: cellsWhere((now, then) => now === 0 && then !== 0),
    solvedNow: before !== undefined && solved && (seen.solvedNow || !seen.solved),
  };
  setSeen(next);
  return next;
}

/**
 * The sheet fills the screen and lies on water. Around it there is only what
 * the moment needs: digit keys for a selected cell, drawing tools while the pen
 * is out, and everything else behind the menu.
 */
export function GameScreen() {
  const { t } = useI18n();
  const [requestedDialog, setRequestedDialog] = useState<Dialog>(null);
  const [generation, setGeneration] = useState<Generation>("idle");
  /** Counts the puzzles started here: each one is a new sheet, and sends the koi on a lap while it is made. */
  const [started, setStarted] = useState(0);
  // The sheet is always ready with these options, so the browser's own print command works too.
  const [printOptions, setPrintOptions] = useState(DEFAULT_PRINT_OPTIONS);
  const [printRequests, setPrintRequests] = useState(0);
  /** The drawing tool in hand, or null while playing with digits. */
  const [tool, setTool] = useState<InkTool | null>(null);
  const [inkColor, setInkColor] = useState<InkColor>(DEFAULT_INK);
  /** The dialog the rules were opened from; closing them goes back there. */
  const [rulesFrom, setRulesFrom] = useState<Dialog>(null);
  const [ripples, setRipples] = useState<readonly Ripple[]>([]);
  /** The puzzle whose tally lies open; a new sheet starts without one. */
  const [tallyOf, setTallyOf] = useState<Puzzle | null>(null);
  /** The aid the first-aid question is about, and the action that asks for it. */
  const [pendingAid, setPendingAid] = useState<{ kind: RequestedAid; action: GameAction } | null>(null);
  const { ledger, credit, reset: resetLedger } = useLedger();
  const [settings, changeSettings] = useSettings();
  const isMaking = generation === "busy";
  // Once nothing is left to lose, help is free and the prices go. A sheet made with advanced options has no prices at all.
  const isPriced = (state: GameState) => settings.scoring && !state.unrated && scoreOf(state).share > 0;
  /** A slip of the finger should not cost petals: if wished, the first aid on a priced sheet is asked about first. */
  const askFirst = (state: GameState, action: GameAction) => {
    const kind = aidOf(state, action);
    if (!kind || !settings.confirmFirstAid || !isPriced(state) || scoreOf(state).aids > 0) return false;
    setPendingAid({ kind, action });
    setRequestedDialog("first-aid");
    return true;
  };
  // Keys ask for help the same way the buttons do.
  const [game, dispatch] = useGame(requestedDialog !== null || isMaking, settings, askFirst, tool !== null);
  const act = (action: GameAction) => {
    if (!game || !askFirst(game, action)) dispatch(action);
  };
  const { updateReady, applyUpdate } = useServiceWorker();
  // While a puzzle is being made the old sheet is gone: only water, disc and koi are left.
  const sheet = isMaking ? null : game;
  // Without a game there is nothing to show, so the new game dialog opens by itself.
  const dialog: Dialog = isMaking ? null : game === null ? "new-game" : requestedDialog;
  const closeDialog = () => setRequestedDialog(null);
  const openRules = (from: Dialog) => {
    setRulesFrom(from);
    setRequestedDialog("score-rules");
  };
  // Whoever switches scoring on is told first what it counts.
  const changeSettingsExplained = (changes: Partial<Settings>) => {
    changeSettings(changes);
    if (changes.scoring && !settings.scoring) openRules("settings");
  };
  const changes = useChanges(sheet);
  // A solved sheet is a picture: nothing on it is selected any more.
  const selected = sheet && !sheet.solved ? sheet.selected : NO_CELL;
  // The stage may be loud only while nobody is working on a cell.
  const isWorking = tool !== null || selected !== NO_CELL;
  // Aids are counted either way; the switch only decides whether they are priced and the result is credited.
  // A sheet made with advanced options plays as if the switch were off.
  const scoring = settings.scoring && !sheet?.unrated;
  const result = sheet && scoreOf(sheet);
  const rating = ratingOf(sheet, scoring, ledger);
  const showsTally = scoring && sheet !== null && tallyOf === sheet.puzzle;

  const bottomRef = useRef<HTMLDivElement>(null);
  const { viewportRef, frameRef, plateRef, depthRef, liveStrokeRef, eraserRef, handlers, transformed, zoomBy, reset } = useBoardView({
    cols: sheet?.puzzle.width ?? 1,
    rows: sheet?.puzzle.height ?? 1,
    resetKey: sheet?.puzzle,
    selected,
    tool,
    bottomRef,
    onSelect: (cell) => dispatch({ type: "select", cell }),
    onExtend: (cell) => dispatch({ type: "extend", cell }),
    onDeselect: (water) => {
      dispatch({ type: "deselect" });
      if (water) setRipples((rings) => [...rings.slice(1 - MAX_RIPPLES), { id: (rings.at(-1)?.id ?? 0) + 1, ...water }]);
    },
    onStroke: (points) => dispatch({ type: "draw", stroke: { color: inkColor, points } }),
    onErase: (x, y, starts) => dispatch({ type: "eraseInk", x, y, starts }),
  });

  const highlighted = useMemo(
    () => new Set(sheet ? runsOfCell(sheet.puzzle, selected).flatMap((run) => run.cells) : []),
    [sheet?.puzzle, selected], // eslint-disable-line react-hooks/exhaustive-deps -- only these two matter
  );
  const extra = useMemo(() => new Set(selected === NO_CELL ? [] : sheet?.extra), [sheet?.extra, selected]);
  const wrong = useMemo(() => new Set(sheet?.marked), [sheet?.marked]);
  const completed = useMemo(
    () => new Set(sheet && settings.markCompletedSums ? completedRuns(sheet) : []),
    [sheet, settings.markCompletedSums],
  );
  // Both only read the digits: the clock ticking does not work them out again.
  const wrongSums = useMemo(
    () => new Set(sheet && settings.markWrongSums ? mismatchedRuns(sheet) : []),
    [sheet?.puzzle, sheet?.values, settings.markWrongSums], // eslint-disable-line react-hooks/exhaustive-deps -- only these matter
  );
  const taken = useMemo(
    () => (sheet && settings.strikeTakenNotes ? takenDigits(sheet) : undefined),
    [sheet?.puzzle, sheet?.values, settings.strikeTakenNotes], // eslint-disable-line react-hooks/exhaustive-deps -- only these matter
  );

  // The first result of a code is the one that counts, and only if the switch is on at the moment of solving.
  const creditSolved = useEffectEvent(() => {
    if (!game?.solved || !settings.scoring || game.unrated || game.credited !== null || isRated(ledger, game.code)) return;
    const entry = creditFor(game, scoreOf(game), Date.now());
    credit(entry);
    dispatch({ type: "credit", points: entry.points });
  });
  // Before the first paint of the solved sheet, so the dock never shows a result without its points.
  useLayoutEffect(() => {
    if (changes.solvedNow) creditSolved();
  }, [changes.solvedNow]);

  // Whatever starts the printing, the dialog or the browser's own command: a solution on paper leaves the sheet worth nothing.
  const markPrinted = useEffectEvent(() => {
    if (printOptions.solution) dispatch({ type: "solutionPrinted" });
  });
  useEffect(() => {
    window.addEventListener("beforeprint", markPrinted);
    return () => window.removeEventListener("beforeprint", markPrinted);
  }, []);

  // Printing waits for the render that puts the chosen options onto the sheet.
  useEffect(() => {
    if (printRequests > 0) window.print();
  }, [printRequests]);

  const startGame = async (request: GenerateRequest, unrated: boolean) => {
    closeDialog();
    setGeneration("busy");
    setStarted((count) => count + 1);
    try {
      dispatch({ type: "start", game: await generateGame(request, unrated) });
      setGeneration("idle");
      setTool(null);
    } catch {
      // The dialog comes back and says so; a game that was running is still there.
      setGeneration("failed");
      setRequestedDialog("new-game");
    }
  };

  const print = (options: PrintOptions) => {
    setPrintOptions(options);
    closeDialog();
    setPrintRequests((count) => count + 1);
  };

  /** What lies on the dock depends on what the player is doing. Each kind is a dock of its own, so it arrives anew. */
  const dockFor = (current: GameState) => {
    if (tool) {
      return {
        kind: "sketch",
        content: (
          <SketchPanel
            game={current}
            dispatch={dispatch}
            tool={tool}
            color={inkColor}
            onTool={setTool}
            onColor={(color) => {
              setInkColor(color);
              setTool("pen");
            }}
            onDone={() => setTool(null)}
          />
        ),
      };
    }
    if (current.solved) {
      const { headline, detail } = resultText(current, t, rating);
      const isRatedNow = rating === "rated" && current.credited !== null;
      return {
        kind: "result",
        content: (
          <>
            <div className={styles.result}>
              {/* Digits are written; stamped is only once, when the sheet is finished. */}
              <Seal className={changes.solvedNow ? styles.stamp : undefined} />
              <p>
                <b>{headline}</b>
                {detail}
                {/* A rated result has its sum here; the time still stands in the bar. */}
                {!isRatedNow && settings.showTimer && ` · ${formatTime(current.elapsedMs)}`}
              </p>
              {isRatedNow && (
                <p className={styles.total}>
                  <b>{t.formatNumber(totalOf(ledger))}</b>
                  {t.total}
                </p>
              )}
            </div>
            {/* Whoever solved by keyboard finds the next step under their fingers, and the sheet is left without a focus ring. */}
            <button
              type="button"
              className={`${controls.primary} ${styles.again}`}
              autoFocus={changes.solvedNow}
              onClick={() => setRequestedDialog("new-game")}
            >
              {t.newGame}
            </button>
          </>
        ),
      };
    }
    if (current.selected === NO_CELL) return null;
    return {
      kind: "input",
      content: (
        <>
          <HelpBar game={current} dispatch={act} priced={isPriced(current)} />
          <InputPanel game={current} dispatch={dispatch} />
        </>
      ),
    };
  };
  const dock = sheet && dockFor(sheet);
  // The result shows on the dock and the making of a puzzle on the stage; both are still announced.
  const status = isMaking ? t.generating : sheet ? statusText(sheet, t, rating) : "";
  const showsStatus = sheet !== null && !sheet.solved;
  // The bar names what the sheet is worth right now; the number only moves when help is asked for.
  const pointsNote =
    !sheet || !result || rating === "none" ? null : rating === "repeat" ? t.alreadyRated : t.points(sheet.credited ?? result.points);
  const account = sheet && result && (
    <>
      <span className={styles.info}>
        <span>
          {sheet.puzzle.width} × {sheet.puzzle.height} · {t.difficultyNames[sheet.difficulty]}
        </span>
        {(settings.showTimer || pointsNote) && (
          <span>
            {settings.showTimer && <span aria-label={t.time}>{formatTime(sheet.elapsedMs)}</span>}
            {settings.showTimer && pointsNote && " · "}
            {pointsNote && <b>{pointsNote}</b>}
          </span>
        )}
      </span>
      {/* Priced, an aid takes as many petals as it costs and a printed solution all of them; unpriced, each takes one. */}
      <Twig
        lost={!scoring ? result.aids : sheet.solutionPrinted ? PETALS_PER_PUZZLE : result.petals}
        celebrate={changes.solvedNow}
        label={t.aidsUsed(result.aids)}
      />
    </>
  );

  return (
    <>
      <div className={styles.screen}>
        <Defs />
        <main ref={viewportRef} className={styles.viewport} data-tool={tool ?? undefined} {...handlers}>
          <Scene
            progress={sheet ? fillRatio(sheet) : 0}
            koi={settings.calmStage ? "none" : isWorking ? "rest" : "swim"}
            lap={started}
            ripples={ripples}
            onRippleEnd={(id) => setRipples((rings) => rings.filter((ring) => ring.id !== id))}
            depthRef={depthRef}
          />
          {/* On wide screens the name stands upright beside the sheet, as the lettering does in a print. */}
          <div className={styles.mark} aria-hidden="true">
            <Wordmark />
            <Seal />
          </div>
          {sheet && (
            <Board
              key={started}
              puzzle={sheet.puzzle}
              label={t.boardLabel}
              values={sheet.values}
              notes={sheet.notes}
              hints={sheet.hints}
              ink={sheet.ink}
              inkColor={inkColor}
              selected={selected}
              extra={extra}
              highlighted={highlighted}
              wrong={wrong}
              completedRuns={completed}
              wrongSums={wrongSums}
              taken={taken}
              fresh={changes.fresh}
              gone={changes.gone}
              checked={sheet.checked}
              fullButWrong={!sheet.solved && !sheet.checked && isFull(sheet)}
              solved={sheet.solved}
              onSelect={(cell) => dispatch({ type: "select", cell })}
              onSelectRun={(run) => dispatch({ type: "selectRun", run })}
              cellLabel={t.cellLabel}
              frameRef={frameRef}
              plateRef={plateRef}
              liveStrokeRef={liveStrokeRef}
              eraserRef={eraserRef}
            />
          )}
        </main>

        {isMaking && (
          <p className={styles.making} aria-hidden="true">
            {t.generating}
          </p>
        )}
        {changes.solvedNow && <PetalStorm />}

        <header className={`${controls.glass} ${styles.bar}`}>
          <IconButton
            icon="menu"
            label={t.menu}
            className={updateReady ? styles.badged : undefined}
            aria-haspopup="dialog"
            onClick={() => setRequestedDialog("menu")}
          />
          {sheet && (
            <>
              {/* With scoring, info line and twig are the way to the tally. */}
              {scoring ? (
                <button
                  type="button"
                  className={styles.account}
                  title={t.tally}
                  aria-expanded={showsTally}
                  onClick={() => setTallyOf(showsTally ? null : sheet.puzzle)}
                >
                  {account}
                </button>
              ) : (
                <div className={styles.account}>{account}</div>
              )}
            </>
          )}
        </header>

        {/* The bar belongs to the twig; zooming and drawing lie on the stage, where they are done. */}
        {sheet && (
          <div className={`${controls.glass} ${styles.strip} ${styles.sketch}`}>
            <IconButton icon="pen" label={t.sketch} aria-pressed={tool !== null} onClick={() => setTool(tool ? null : "pen")} />
          </div>
        )}
        {sheet && (
          <div className={`${controls.glass} ${styles.strip} ${styles.zoom}`} data-transformed={transformed || undefined}>
            {/* Fingers pinch; these two are for the mouse. */}
            <IconButton icon="plus" label={t.zoomIn} className={styles.mouseOnly} onClick={() => zoomBy(1)} />
            <IconButton icon="minus" label={t.zoomOut} className={styles.mouseOnly} onClick={() => zoomBy(-1)} />
            {transformed && <IconButton icon="fit" label={t.fitBoard} onClick={reset} />}
          </div>
        )}

        <div ref={bottomRef} className={styles.bottom}>
          <div className={styles.float}>
            <p className={showsStatus ? `${controls.slip} ${styles.status}` : styles.unseen} role="status">
              {status}
            </p>
            {sheet && selected !== NO_CELL && !tool && <CombinationSlips game={sheet} />}
            {sheet && result && showsTally && <Tally game={sheet} result={result} isRepeat={rating === "repeat"} />}
          </div>
          {dock && (
            <div key={dock.kind} className={`${controls.glass} ${styles.dock}`}>
              {dock.content}
            </div>
          )}
        </div>

        <Menu
          open={dialog === "menu"}
          code={game?.code}
          onNewGame={() => setRequestedDialog("new-game")}
          onPrint={game ? () => setRequestedDialog("print") : undefined}
          total={settings.scoring ? totalOf(ledger) : undefined}
          onScore={() => setRequestedDialog("score")}
          onSettings={() => setRequestedDialog("settings")}
          onAbout={() => setRequestedDialog("about")}
          onUpdate={updateReady ? applyUpdate : undefined}
          onClose={closeDialog}
        />
        <NewGameDialog
          open={dialog === "new-game"}
          replacesGame={game !== null && !game.solved}
          canCancel={game !== null}
          failed={generation === "failed"}
          scoring={settings.scoring}
          onStart={startGame}
          onCancel={closeDialog}
        />
        <PrintDialog
          open={dialog === "print"}
          devalues={scoring && game !== null && !game.solved && !game.solutionPrinted}
          onPrint={print}
          onCancel={closeDialog}
        />
        <ScoreDialog
          open={dialog === "score"}
          ledger={ledger}
          onRules={() => openRules("score")}
          onReset={resetLedger}
          onClose={closeDialog}
        />
        <ScoreRules open={dialog === "score-rules"} onClose={() => setRequestedDialog(rulesFrom)} />
        <SettingsDialog
          open={dialog === "settings"}
          settings={settings}
          onChange={changeSettingsExplained}
          onClose={closeDialog}
        />
        <AboutDialog open={dialog === "about"} onClose={closeDialog} />
        <FirstAidDialog
          open={dialog === "first-aid"}
          aid={pendingAid?.kind ?? null}
          onConfirm={() => {
            if (pendingAid) dispatch(pendingAid.action);
            closeDialog();
          }}
          onCancel={closeDialog}
        />
      </div>

      {game && <PrintSheet game={game} options={printOptions} t={t} />}
    </>
  );
}
