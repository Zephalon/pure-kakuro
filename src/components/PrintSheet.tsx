import type { GameState } from "@/game/state";
import { APP_NAME } from "@/i18n/locale";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { Board } from "./Board";
import styles from "./PrintSheet.module.css";

export interface PrintOptions {
  content: "empty" | "progress";
  /** Only applies to the current state. */
  notes: boolean;
  solution: boolean;
}

export const DEFAULT_PRINT_OPTIONS: PrintOptions = { content: "empty", notes: false, solution: false };

interface Props {
  game: GameState;
  options: PrintOptions;
  t: Dictionary;
}

/** Invisible on screen; on paper it is the only thing that shows. */
export function PrintSheet({ game, options, t }: Props) {
  const { puzzle } = game;
  const showsProgress = options.content === "progress";
  const pages = [
    {
      title: APP_NAME,
      values: showsProgress ? game.values : undefined,
      notes: showsProgress && options.notes ? game.notes : undefined,
      // Handwritten notes are notes too, so the same option covers them.
      ink: showsProgress && options.notes ? game.ink : undefined,
    },
    ...(options.solution ? [{ title: t.solution, values: puzzle.solution, notes: undefined, ink: undefined }] : []),
  ];

  return (
    <div className={styles.sheet} aria-hidden="true">
      {pages.map(({ title, values, notes, ink }) => (
        <section key={title} className={styles.page}>
          <header className={styles.header}>
            <b className={styles.title}>{title}</b>
            <span>
              {puzzle.width} × {puzzle.height} · {t.difficultyNames[game.difficulty]} · {game.code}
            </span>
          </header>
          <Board puzzle={puzzle} label={title} values={values} notes={notes} ink={ink} />
        </section>
      ))}
    </div>
  );
}
