import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { buildTheme, Theme } from '../theme/themes';
import { defaultData, loadLocal, loadRemote, saveLocal, saveRemote } from './storage';
import type { AppData, CollectionKey, Settings } from './types';
import { Words, wordsFor } from '../lib/words';

export type SyncStatus = 'local' | 'synced' | 'saving' | 'offline';

interface DataState {
  data: AppData;
  ready: boolean;
  sync: SyncStatus;
  theme: Theme;
  upsert<K extends CollectionKey>(key: K, item: AppData[K][number]): void;
  remove(key: CollectionKey, id: string): void;
  updateSettings(patch: Partial<Settings>): void;
  replaceAll(data: AppData): void;
}

const Ctx = createContext<DataState | null>(null);

function useClock(minutes: number) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), minutes * 60000);
    return () => clearInterval(t);
  }, [minutes]);
  return now;
}

export function DataProvider({ userId, cloud, children }: { userId: string; cloud: boolean; children: React.ReactNode }) {
  const [data, setData] = useState<AppData>(defaultData);
  const [ready, setReady] = useState(false);
  const [sync, setSync] = useState<SyncStatus>(cloud ? 'saving' : 'local');
  const remoteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loaded = useRef(false);

  // Load: the copy on this device first (instant), then the cloud copy wins.
  useEffect(() => {
    let cancelled = false;
    loaded.current = false;
    (async () => {
      const local = await loadLocal(userId);
      if (cancelled) return;
      if (local) setData(local);
      if (!cloud) {
        setReady(true);
        loaded.current = true;
        return;
      }
      try {
        const remote = await loadRemote(userId);
        if (cancelled) return;
        if (remote) {
          setData(remote);
          await saveLocal(userId, remote);
        } else if (local) {
          await saveRemote(userId, local);
        }
        setSync('synced');
      } catch {
        setSync('offline');
      }
      if (!cancelled) {
        setReady(true);
        loaded.current = true;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, cloud]);

  const persist = useCallback(
    (next: AppData) => {
      if (!loaded.current) return;
      saveLocal(userId, next);
      if (!cloud) return;
      setSync('saving');
      if (remoteTimer.current) clearTimeout(remoteTimer.current);
      remoteTimer.current = setTimeout(() => {
        saveRemote(userId, next)
          .then(() => setSync('synced'))
          .catch(() => setSync('offline'));
      }, 800);
    },
    [userId, cloud],
  );

  const change = useCallback(
    (fn: (d: AppData) => AppData) => {
      setData((prev) => {
        const next = fn(prev);
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const now = useClock(5);
  const { theme: themeId, customAccent, autoDark } = data.settings;
  const night = now.getHours() >= 21 || now.getHours() < 6;
  const theme = useMemo(() => {
    const id = autoDark && night && themeId === 'light' ? 'calm' : themeId;
    return buildTheme(id, customAccent);
  }, [themeId, customAccent, autoDark, night]);

  const value: DataState = {
    data,
    ready,
    sync,
    theme,
    upsert(key, item) {
      change((d) => {
        const list = d[key] as { id: string }[];
        const exists = list.some((x) => x.id === item.id);
        const nextList = exists ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];
        return { ...d, [key]: nextList };
      });
    },
    remove(key, id) {
      change((d) => ({ ...d, [key]: (d[key] as { id: string }[]).filter((x) => x.id !== id) }));
    },
    updateSettings(patch) {
      change((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
    },
    replaceAll(next) {
      change(() => next);
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useData(): DataState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useData outside DataProvider');
  return v;
}

/** Phrases in the form the user chose (feminine, masculine or neutral). */
export function useWords(): Words {
  return wordsFor(useData().data.settings.address);
}

export function useTheme(): Theme {
  return useData().theme;
}
