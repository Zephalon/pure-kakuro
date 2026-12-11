"use client";

import { useState, type FormEvent } from "react";
import { useI18n } from "@/i18n/I18nProvider";
import controls from "./controls.module.css";
import { Modal } from "./Modal";
import modal from "./Modal.module.css";
import { Petals } from "./Petal";
import styles from "./PrintDialog.module.css";
import { DEFAULT_PRINT_OPTIONS, type PrintOptions } from "./PrintSheet";

interface Props {
  open: boolean;
  /** Printing the solution would leave the running puzzle worth nothing; the dialog says so beforehand. */
  devalues: boolean;
  onPrint: (options: PrintOptions) => void;
  onCancel: () => void;
}

export function PrintDialog({ open, devalues, onPrint, onCancel }: Props) {
  const { t } = useI18n();
  const [options, setOptions] = useState(DEFAULT_PRINT_OPTIONS);
  const contents = [
    { value: "empty", label: t.printEmpty },
    { value: "progress", label: t.printProgress },
  ] satisfies { value: PrintOptions["content"]; label: string }[];
  const extras = [
    { key: "notes", label: t.printNotes, disabled: options.content === "empty" },
    { key: "solution", label: t.printSolution, disabled: false },
  ] satisfies { key: "notes" | "solution"; label: string; disabled: boolean }[];

  const submit = (event: FormEvent) => {
    event.preventDefault();
    onPrint(options);
  };

  return (
    <Modal open={open} title={t.print} onDismiss={onCancel}>
      <form className={modal.form} onSubmit={submit}>
        <fieldset className={modal.group}>
          <legend className={modal.legend}>{t.printContent}</legend>
          <div className={styles.choices}>
            {contents.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                className={controls.option}
                aria-pressed={options.content === value}
                onClick={() => setOptions({ ...options, content: value })}
              >
                {label}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className={modal.group}>
          <legend className={modal.legend}>{t.printExtras}</legend>
          <div className={styles.choices}>
            {extras.map(({ key, label, disabled }) => (
              <button
                key={key}
                type="button"
                role="checkbox"
                className={controls.option}
                aria-checked={options[key] && !disabled}
                disabled={disabled}
                onClick={() => setOptions({ ...options, [key]: !options[key] })}
              >
                {label}
              </button>
            ))}
          </div>
        </fieldset>

        <p className={modal.message} role="status">
          {devalues && options.solution && (
            <>
              <Petals count={1} /> {t.printWorthNotice}
            </>
          )}
        </p>

        <div className={modal.actions}>
          <button type="button" className={controls.button} onClick={onCancel}>
            {t.cancel}
          </button>
          <button type="submit" className={controls.primary} data-autofocus>
            {t.print}
          </button>
        </div>
      </form>
    </Modal>
  );
}
