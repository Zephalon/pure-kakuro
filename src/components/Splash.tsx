import { Seal } from "./Seal";
import styles from "./Splash.module.css";
import { Wordmark } from "./Wordmark";

/** Static first paint, shown until the app knows the language and the saved game. */
export function Splash() {
  return (
    <div className={styles.splash}>
      <Seal />
      <Wordmark />
    </div>
  );
}
