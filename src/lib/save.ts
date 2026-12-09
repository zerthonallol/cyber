export interface Save {
  /** максимальная пройденная сюжетная ночь (0–5) */
  progress: number;
  /** концовка просмотрена → открыт бесконечный режим */
  ending: boolean;
  /** лучшая пережитая ночь в бесконечном режиме (6+), 0 если нет */
  best: number;
}

const KEY = 'jupiter_save_v2';

export const EMPTY_SAVE: Save = { progress: 0, ending: false, best: 0 };

export function loadSave(): Save {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...EMPTY_SAVE };
    const o = JSON.parse(raw);
    return {
      progress: Math.max(0, Math.min(5, Number(o.progress) || 0)),
      ending: !!o.ending && Number(o.progress) >= 5,
      best: Math.max(0, Number(o.best) || 0)
    };
  } catch {
    return { ...EMPTY_SAVE };
  }
}

export function persistSave(s: Save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}
