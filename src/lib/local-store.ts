/**
 * A value kept in localStorage that React can subscribe to with
 * `useSyncExternalStore`. Works without storage too (private mode), the value
 * then lasts until the page is closed.
 */
export interface LocalStore<T> {
  subscribe(listener: () => void): () => void;
  get(): T;
  set(value: T): void;
}

export function createLocalStore<T>(
  key: string,
  /** Turns the stored text (or null if nothing is stored) into a value. */
  decode: (raw: string | null) => T,
  encode: (value: T) => string,
): LocalStore<T> {
  const listeners = new Set<() => void>();
  let fallback: string | null = null;
  let cache: { raw: string | null; value: T } | undefined;

  const read = (): string | null => {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return fallback;
    }
  };

  return {
    subscribe(listener) {
      listeners.add(listener);
      window.addEventListener("storage", listener);
      return () => {
        listeners.delete(listener);
        window.removeEventListener("storage", listener);
      };
    },
    // The same stored text always yields the same object, as React requires of a snapshot.
    get() {
      const raw = read();
      if (!cache || cache.raw !== raw) cache = { raw, value: decode(raw) };
      return cache.value;
    },
    set(value) {
      fallback = encode(value);
      try {
        window.localStorage.setItem(key, fallback);
      } catch {
        // Without storage the choice only lasts for this visit.
      }
      listeners.forEach((listener) => listener());
    },
  };
}
