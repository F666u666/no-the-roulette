import { useEffect, useRef, useState, useCallback } from 'react';
import type { AppData } from '../models/types';
import { loadData, saveData } from '../services/storage';
export function useStore() {
  const [data, setData] = useState<AppData | null>(null);
  const current = useRef<AppData | null>(null);
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const writing = useRef(false);
  const pending = useRef<AppData | null>(null);
  useEffect(() => {
    let alive = true;
    void loadData()
      .then((d) => {
        if (alive) {
          current.current = d;
          setData(d);
        }
      })
      .catch((e) => {
        if (alive) setLoadError(e instanceof Error ? e.message : '端末データを読み込めません。');
      });
    return () => {
      alive = false;
    };
  }, []);
  const persist = useCallback((next: AppData) => {
    // Each immutable snapshot includes every previous edit. Allow one
    // transaction in flight and retain only the newest complete successor,
    // even when the roster or scoring options are tapped in rapid succession.
    pending.current = next;
    if (writing.current) return;
    writing.current = true;
    void (async () => {
      try {
        while (pending.current) {
          const snapshot = pending.current;
          pending.current = null;
          try {
            await saveData(snapshot);
            setSaveError('');
          } catch {
            setSaveError('端末に保存できませんでした。空き容量を確認して再試行してください。');
          }
        }
      } finally {
        writing.current = false;
      }
    })();
  }, []);
  const update = useCallback(
    (change: (d: AppData) => AppData) => {
      if (!current.current) return;
      const next = change(current.current);
      current.current = next;
      setData(next);
      persist(next);
    },
    [persist],
  );
  return {
    data,
    update,
    loadError,
    saveError,
    retrySave: () => {
      if (current.current) persist(current.current);
    },
  };
}
