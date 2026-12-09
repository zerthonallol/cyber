import { useEffect, useRef } from 'react';
import { createGame } from './engine';
import { GAME_HTML } from './markup';

export interface WinInfo {
  ending?: boolean;
  sub?: string;
}

export interface GameCallbacks {
  onWin: (night: number) => WinInfo;
  onLose: (night: number) => { sub?: string };
  onMenu: () => void;
  onEnding: () => void;
  onError: () => void;
}

export interface NightRequest {
  night: number;
  brief: boolean;
  nonce: number;
}

interface Props {
  active: boolean;
  request: NightRequest | null;
  callbacks: GameCallbacks;
}

interface Engine {
  begin: (n: number, o?: { brief?: boolean }) => void;
  setActive: (v: boolean) => void;
  destroy: () => void;
}

export default function Game({ active, request, callbacks }: Props) {
  const rootRef = useRef<HTMLDivElement>(null);
  const engRef = useRef<Engine | null>(null);
  const cbRef = useRef(callbacks);
  cbRef.current = callbacks;

  useEffect(() => {
    let eng: Engine | null = null;
    try {
      eng = createGame(rootRef.current, {
        onWin: (n: number) => cbRef.current.onWin(n),
        onLose: (n: number) => cbRef.current.onLose(n),
        onMenu: () => cbRef.current.onMenu(),
        onEnding: () => cbRef.current.onEnding()
      }) as Engine;
    } catch (e) {
      console.error(e);
      cbRef.current.onError();
    }
    engRef.current = eng;
    return () => {
      eng?.destroy();
      engRef.current = null;
    };
  }, []);

  useEffect(() => {
    const e = engRef.current;
    if (!e) return;
    e.setActive(active);
    if (active && request) e.begin(request.night, { brief: request.brief });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, request?.nonce]);

  return (
    <div
      ref={rootRef}
      className="gameroot"
      style={{ position: 'fixed', inset: 0, background: '#000', display: active ? 'block' : 'none' }}
      dangerouslySetInnerHTML={{ __html: GAME_HTML }}
    />
  );
}
