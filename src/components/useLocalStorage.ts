"use client";

import { createElement, useCallback, useMemo, useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
// Retain the current session when storage is disabled or full.
const temporary = new Map<string, string | null>();
// All the bookmark and log buttons on a page share the same parsed collections.
const collections = new Map<string, { raw: string; value: unknown }>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}

function read(key: string) {
  if (temporary.has(key)) return temporary.get(key) ?? null;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function StorageWarning() {
  const failed = useSyncExternalStore(subscribe, () => temporary.size > 0, () => false);
  return failed ? createElement("p", { className: "notice", role: "alert" },
    "Browser storage is full or disabled. Some changes will be lost when you reload this page.") : null;
}

/** Pass a stable fallback, also used during SSR and hydration. */
export function useLocalStorage<T>(key: string, fallback: T): [T, (value: T | null) => void] {
  const raw = useSyncExternalStore(subscribe, () => read(key), () => null);
  const value = useMemo(() => {
    if (raw === null) return fallback;
    try {
      const cached = collections.get(key);
      if (cached?.raw === raw) return cached.value as T;
      const parsed = JSON.parse(raw) as T;
      if (key === "sf.savedFlights" || key === "sf.logbook") collections.set(key, { raw, value: parsed });
      return parsed;
    } catch {
      return fallback;
    }
  }, [raw, fallback, key]);

  const set = useCallback(
    (next: T | null) => {
      const serialized = next === null ? null : JSON.stringify(next);
      try {
        if (serialized === null) localStorage.removeItem(key);
        else localStorage.setItem(key, serialized);
        temporary.delete(key);
      } catch {
        temporary.set(key, serialized);
      }
      listeners.forEach((l) => l());
    },
    [key],
  );
  return [value, set];
}

const noop = () => () => {};
export function useHydrated(): boolean {
  return useSyncExternalStore(noop, () => true, () => false);
}
