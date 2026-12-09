import { useCallback, useMemo, useRef, useState } from 'react';
import Game, { type GameCallbacks, type NightRequest } from './game/Game';
import Menu from './menu/Menu';
import Ending from './menu/Ending';
import { EMPTY_SAVE, loadSave, persistSave, type Save } from './lib/save';
import { getCtx } from './lib/sound';

type Screen = 'menu' | 'game' | 'ending';

export default function App() {
  const [screen, setScreen] = useState<Screen>('menu');
  const [save, setSave] = useState<Save>(() => loadSave());
  const saveRef = useRef(save);
  const [gameMounted, setGameMounted] = useState(false);
  const [request, setRequest] = useState<NightRequest | null>(null);
  const [justUnlocked, setJustUnlocked] = useState(false);
  const [endingFirst, setEndingFirst] = useState(false);
  const [error, setError] = useState(false);

  const update = useCallback((s: Save) => {
    saveRef.current = s;
    setSave(s);
    persistSave(s);
  }, []);

  const startNight = useCallback((n: number) => {
    try {
      getCtx(); // разблокировать звук прямо в жесте пользователя (важно для iOS)
    } catch {
      /* ignore */
    }
    setJustUnlocked(false);
    setGameMounted(true);
    setRequest({ night: n, brief: saveRef.current.progress === 0 && n === 1, nonce: Date.now() });
    setScreen('game');
  }, []);

  const playEnding = useCallback(() => {
    try {
      getCtx();
    } catch {
      /* ignore */
    }
    setEndingFirst(!saveRef.current.ending);
    setScreen('ending');
  }, []);

  const finishEnding = useCallback(() => {
    const s = saveRef.current;
    if (!s.ending) {
      update({ ...s, progress: 5, ending: true });
      setJustUnlocked(true);
    }
    setScreen('menu');
  }, [update]);

  const callbacks: GameCallbacks = useMemo(
    () => ({
      onWin: (n) => {
        const s = saveRef.current;
        const ns: Save = { ...s };
        if (n <= 5) ns.progress = Math.max(s.progress, n);
        else ns.best = Math.max(s.best, n);
        update(ns);
        if (n < 5) return { sub: `Ночь ${n} из 5 пройдена. Открыта ночь ${n + 1}.` };
        if (n === 5) {
          if (!s.ending) return { ending: true, sub: 'Все 5 ночей пройдены. Пришло время узнать правду...' };
          return { sub: 'Ночь 5 пройдена. Бесконечный режим открыт.' };
        }
        return { sub: `Ночь ${n} пережита. Серия: ${n - 5} · рекорд: ${ns.best - 5}.` };
      },
      onLose: (n) => {
        if (n > 5) {
          const best = saveRef.current.best;
          return { sub: `Серия: ${n - 6} · рекорд: ${best >= 6 ? best - 5 : 0}` };
        }
        return {};
      },
      onMenu: () => setScreen('menu'),
      onEnding: () => playEnding(),
      onError: () => setError(true)
    }),
    [update, playEnding]
  );

  return (
    <>
      {gameMounted && <Game active={screen === 'game'} request={request} callbacks={callbacks} />}
      {screen === 'menu' && (
        <Menu
          save={save}
          justUnlocked={justUnlocked}
          onPlayNight={startNight}
          onEnding={playEnding}
          onReset={() => {
            update({ ...EMPTY_SAVE });
            setJustUnlocked(false);
          }}
        />
      )}
      {screen === 'ending' && <Ending firstTime={endingFirst} onDone={finishEnding} />}
      {error && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 99, background: '#000c', color: '#fff', display: 'grid', placeItems: 'center', padding: 24, textAlign: 'center' }}>
          Не удалось запустить WebGL. Включите аппаратное ускорение в браузере и перезагрузите страницу.
        </div>
      )}
    </>
  );
}
