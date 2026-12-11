"use client";

import { useEffect, useId, useRef, type MouseEvent, type ReactNode } from "react";
import controls from "./controls.module.css";
import styles from "./Modal.module.css";

interface Props {
  open: boolean;
  title: ReactNode;
  /** A drawer slides in from the side and also closes on a tap beside it. */
  variant?: "dialog" | "drawer";
  /** Called on Escape. Leave out for a dialog that must be answered. */
  onDismiss?: () => void;
  children: ReactNode;
}

/**
 * Modal dialog on the native <dialog>, which handles focus and the backdrop.
 * Focus starts on the element marked `data-autofocus`. React's `autoFocus`
 * does not help here: it fires while the dialog is still closed, and
 * `showModal()` then moves focus to the first focusable element.
 */
export function Modal({ open, title, variant = "dialog", onDismiss, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const element = dialog.current;
    if (!element || element.open === open) return;
    if (!open) return element.close();
    element.showModal();
    element.querySelector<HTMLElement>("[data-autofocus]")?.focus();
  }, [open]);

  /** The backdrop belongs to the dialog element, so a click on it shows up here, outside the box. */
  const dismissOnBackdrop = (event: MouseEvent<HTMLDialogElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const isInside =
      event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
    // Clicks made with the keyboard carry no position.
    if (!isInside && event.detail !== 0) onDismiss?.();
  };

  return (
    <dialog
      ref={dialog}
      className={`${controls.glass} ${styles.dialog} ${variant === "drawer" ? styles.drawer : ""}`}
      aria-labelledby={titleId}
      onClick={variant === "drawer" ? dismissOnBackdrop : undefined}
      onCancel={(event) => {
        event.preventDefault(); // closing is decided by `open`, not by the browser
        onDismiss?.();
      }}
    >
      <h2 id={titleId} className={styles.title}>
        {title}
      </h2>
      {children}
    </dialog>
  );
}
