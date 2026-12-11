import { APP_NAME } from "@/i18n/locale";
import styles from "./Wordmark.module.css";

/** The app name is the same in every language, so it can render before the locale is known. */
export function Wordmark({ as: Tag = "span" }: { as?: "span" | "h1" }) {
  return <Tag className={styles.wordmark}>{APP_NAME}</Tag>;
}
