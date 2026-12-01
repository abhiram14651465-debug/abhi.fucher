import { useState, useEffect, useCallback } from "react";

export function usePersistentState<T>(
  storageKey: string,
  defaultValue: T,
  onStorageError?: (message: string) => void
): [T, (value: T | ((prev: T) => T)) => void] {
  const [state, setState] = useState<T>(() => {
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw !== null) {
        return JSON.parse(raw) as T;
      }
    } catch (err) {
      onStorageError?.(`Failed reading localStorage key "${storageKey}": ${String(err)}`);
    }
    return defaultValue;
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(state));
    } catch (err) {
      onStorageError?.(`Failed saving localStorage key "${storageKey}": ${String(err)}`);
    }
  }, [storageKey, state, onStorageError]);

  const setPersistentState = useCallback((value: T | ((prev: T) => T)) => {
    setState((prev) => (typeof value === "function" ? (value as (p: T) => T)(prev) : value));
  }, []);

  return [state, setPersistentState];
}

export function calculateLocalStorageBytes(): number {
  let total = 0;
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith("abhi_fucher_")) {
        const val = window.localStorage.getItem(key) || "";
        total += (key.length + val.length) * 2;
      }
    }
  } catch {
    return 0;
  }
  return total;
}
