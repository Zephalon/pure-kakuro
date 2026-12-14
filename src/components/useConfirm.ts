"use client";

import { useEffect, useState } from "react";

/** How long an armed action waits for its second tap. */
const CONFIRM_MS = 3000;

/**
 * For actions that cannot be undone: the first tap arms, the second one acts.
 * Left alone, the action disarms again.
 */
export function useConfirm(action: () => void): [armed: boolean, tap: () => void] {
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const timer = window.setTimeout(() => setArmed(false), CONFIRM_MS);
    return () => window.clearTimeout(timer);
  }, [armed]);

  return [
    armed,
    () => {
      if (armed) action();
      setArmed(!armed);
    },
  ];
}
