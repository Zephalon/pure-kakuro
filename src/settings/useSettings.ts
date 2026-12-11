"use client";

import { useEffect, useSyncExternalStore } from "react";
import { DEFAULT_SETTINGS, settingsStore, type Settings } from "./settings";

const getServerSettings = () => DEFAULT_SETTINGS;

export function useSettings(): [Settings, (changes: Partial<Settings>) => void] {
  const settings = useSyncExternalStore(settingsStore.subscribe, settingsStore.get, getServerSettings);

  // "system" removes the attribute, so the CSS falls back to the device preference.
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === "system") delete root.dataset.theme;
    else root.dataset.theme = settings.theme;
  }, [settings.theme]);

  return [settings, (changes) => settingsStore.set({ ...settingsStore.get(), ...changes })];
}
