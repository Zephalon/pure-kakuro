"use client";

import { AID_PRICES } from "@/engine/score";
import type { RequestedAid } from "@/game/state";
import { useI18n } from "@/i18n/I18nProvider";
import controls from "./controls.module.css";
import { Modal } from "./Modal";
import modal from "./Modal.module.css";

interface Props {
  open: boolean;
  /** The aid asked for. It stays set while the dialog closes, so its text does not vanish on the way out. */
  aid: RequestedAid | null;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Asked before the first aid on a rated puzzle, so a slip of the finger costs nothing. Staying out is the default. */
export function FirstAidDialog({ open, aid, onConfirm, onCancel }: Props) {
  const { t } = useI18n();
  return (
    <Modal open={open} title={t.firstAidTitle} onDismiss={onCancel}>
      <div className={modal.form}>
        <p className={modal.message}>{aid && t.firstAidWarning(t[aid], AID_PRICES[aid])}</p>
        <div className={modal.actions}>
          <button type="button" className={controls.button} onClick={onCancel} data-autofocus>
            {t.cancel}
          </button>
          <button type="button" className={controls.primary} onClick={onConfirm}>
            {t.useAid}
          </button>
        </div>
      </div>
    </Modal>
  );
}
