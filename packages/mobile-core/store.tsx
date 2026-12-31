import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

/** One saved object for the whole app. It stands in for the server until the backend exists. */
export function makeStore<S extends object>(
  key: string,
  initial: S,
  options?: { sanitizeOnLoad?: (saved: Partial<S>, fallback: S) => S },
) {
  type Value = { state: S; ready: boolean; set: (change: (s: S) => Partial<S>) => void };
  const Context = createContext<Value | null>(null);

  function Provider({ children }: { children: React.ReactNode }) {
    const [state, setState] = useState<S>(initial);
    const [ready, setReady] = useState(false);
    const loaded = useRef(false);
    useEffect(() => {
      AsyncStorage.getItem(key)
        .then(text => {
          if (text) {
            const parsed = JSON.parse(text) as Partial<S>;
            setState(options?.sanitizeOnLoad ? options.sanitizeOnLoad(parsed, initial) : { ...initial, ...parsed });
          }
        })
        // A damaged save must never stop the app from opening: start fresh.
        .catch(() => {})
        .finally(() => {
          loaded.current = true;
          setReady(true);
        });
    }, []);
    useEffect(() => {
      if (loaded.current) {
        AsyncStorage.setItem(key, JSON.stringify(state)).catch(() => {});
      }
    }, [state]);
    const set = useCallback((change: (s: S) => Partial<S>) => setState(s => ({ ...s, ...change(s) })), []);
    const value = useMemo(() => ({ state, ready, set }), [state, ready, set]);
    return <Context.Provider value={value}>{children}</Context.Provider>;
  }

  function useStore() {
    const value = useContext(Context);
    if (!value) {
      throw new Error('Store provider is missing');
    }
    return value;
  }
  return { Provider, useStore };
}
