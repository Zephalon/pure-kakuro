/** How long a finger has to rest before a press counts as a long press. */
export const LONG_PRESS_MS = 350;

/** A short buzz as feedback for a long press, where the device supports it. */
export const buzz = () => navigator.vibrate?.(10);
