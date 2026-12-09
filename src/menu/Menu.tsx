import { useEffect, useRef, useState, type ReactNode } from 'react';
import MenuScene from './MenuScene';
import { audioReady, createAmbient, getCtx, isMuted, setMuted, uiClick, uiDeny, uiHover, type Ambient } from '../lib/sound';
import type { Save } from '../lib/save';
import './menu.css';

export const TG_URL = 'https://t.me/zerthonalgames';

interface Props {
  save: Save;
  justUnlocked: boolean;
  onPlayNight: (n: number) => void;
  onEnding: () => void;
  onReset: () => void;
}

const NIGHTS = [
  { n: 1, title: 'Первый обход', desc: 'Только основы. Один Кей бродит по левому коридору.' },
  { n: 2, title: 'Скрежет', desc: 'Появляется второй Кей и вентиляция.' },
  { n: 3, title: 'Хозяин', desc: 'Просыпается огромный Master Key.' },
  { n: 4, title: 'Слаженность', desc: 'Кеи действуют вместе и говорят голосами экипажа.' },
  { n: 5, title: 'Последняя смена', desc: 'Ночь кошмара. Доживите до рассвета — и узнайте правду.' }
];

function TgIcon() {
  return (
    <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden>
      <path
        fill="currentColor"
        d="M21.9 4.3 18.7 19.4c-.2 1.1-.9 1.3-1.8.8l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.4-5 9.1-8.2c.4-.4-.1-.5-.6-.2L6.2 13 1.4 11.5c-1-.3-1-1 .2-1.5L20.4 2.8c.9-.3 1.6.2 1.5 1.5Z"
      />
    </svg>
  );
}

function MenuButton(props: {
  idx?: string;
  label: string;
  sub?: string;
  onClick: () => void;
  variant?: 'primary' | 'locked' | 'ghost' | 'danger';
  icon?: ReactNode;
}) {
  return (
    <button
      className={'mn-btn ' + (props.variant ? 'mn-' + props.variant : '')}
      onClick={props.onClick}
      onPointerEnter={(e) => e.pointerType === 'mouse' && uiHover()}
    >
      <span className="mn-btn-idx">{props.idx}</span>
      <span className="mn-btn-txt">
        <b>{props.label}</b>
        {props.sub && <small>{props.sub}</small>}
      </span>
      <span className="mn-btn-ico">{props.icon ?? '›'}</span>
    </button>
  );
}

export default function Menu({ save, justUnlocked, onPlayNight, onEnding, onReset }: Props) {
  const [view, setView] = useState<'main' | 'nights' | 'help'>('main');
  const [muted, setMutedState] = useState(isMuted());
  const [hint, setHint] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);
  const [needSound, setNeedSound] = useState(!audioReady());
  const panelRef = useRef<HTMLDivElement>(null);
  const ambRef = useRef<Ambient | null>(null);
  const hintTimer = useRef<number>(0);

  const nextNight = Math.min(5, save.progress + 1);
  const finished = save.progress >= 5;
  const needEnding = finished && !save.ending;
  const endlessOpen = save.ending;
  const bestStreak = save.best >= 6 ? save.best - 5 : 0;

  const showHint = (t: string) => {
    setHint(t);
    window.clearTimeout(hintTimer.current);
    hintTimer.current = window.setTimeout(() => setHint(''), 2800);
  };

  // эмбиент меню
  useEffect(() => {
    const start = () => {
      if (ambRef.current) return;
      try {
        getCtx();
        ambRef.current = createAmbient(55);
        setNeedSound(false);
      } catch {
        /* ignore */
      }
    };
    if (audioReady()) start();
    else {
      window.addEventListener('pointerdown', start, { once: true });
      window.addEventListener('keydown', start, { once: true });
    }
    return () => {
      window.removeEventListener('pointerdown', start);
      window.removeEventListener('keydown', start);
      ambRef.current?.stop();
      ambRef.current = null;
    };
  }, []);

  // 3D-наклон панели от курсора
  useEffect(() => {
    const el = panelRef.current;
    if (!el) return;
    const mq = window.matchMedia('(pointer:fine)');
    if (!mq.matches) return;
    const onMove = (e: PointerEvent) => {
      const x = e.clientX / window.innerWidth - 0.5;
      const y = e.clientY / window.innerHeight - 0.5;
      el.style.setProperty('--ry', (x * 9).toFixed(2) + 'deg');
      el.style.setProperty('--rx', (-y * 7).toFixed(2) + 'deg');
    };
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  const toggleMute = () => {
    const m = !muted;
    setMuted(m);
    setMutedState(m);
    if (!m) uiClick();
  };

  const fullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else {
        await document.documentElement.requestFullscreen();
        try {
          await (screen.orientation as unknown as { lock: (o: string) => Promise<void> }).lock('landscape');
        } catch {
          /* ignore */
        }
      }
    } catch {
      /* ignore */
    }
  };

  const go = (n: number) => {
    uiClick();
    onPlayNight(n);
  };

  const nightState = (n: number) => (n <= save.progress ? 'done' : n === save.progress + 1 ? 'open' : 'locked');

  return (
    <div className="mn-root">
      <MenuScene />
      <div className="mn-shade" />
      <div className="mn-scan" />

      <div className="mn-top">
        <div className="mn-rec">
          <i /> REC · EUROPA-4 // ARCHIVE
        </div>
        <div className="mn-top-btns">
          <a className="mn-tgchip" href={TG_URL} target="_blank" rel="noopener noreferrer">
            <TgIcon /> <span>Следить за разработкой</span>
          </a>
          <button className="mn-round" onClick={toggleMute} aria-label="Звук" title="Звук">
            {muted ? '🔇' : '🔊'}
          </button>
          <button className="mn-round" onClick={fullscreen} aria-label="Во весь экран" title="Во весь экран">
            ⛶
          </button>
        </div>
      </div>

      <div className="mn-stage">
        <div className="mn-panel" ref={panelRef}>
          {view === 'main' && (
            <div className="mn-view" key="main">
              <div className="mn-kicker">2011-11-14 // JUPITER ORBITAL LOG</div>
              <h1 className="mn-title">
                <span>ИНЦИДЕНТ</span>
                <span>НА ЮПИТЕРЕ</span>
                <em>2011</em>
              </h1>
              <div className="mn-sub">ОРБИТАЛЬНАЯ СТАНЦИЯ «ЕВРОПА-4»</div>

              {justUnlocked && (
                <div className="mn-unlocked">∞ Открыт бесконечный режим — Кеи больше не спят</div>
              )}

              <div className="mn-list">
                {needEnding ? (
                  <MenuButton variant="primary" idx="▶" label="ФИНАЛ" sub="Пять ночей позади — узнайте правду" icon="🎬" onClick={() => { uiClick(); onEnding(); }} />
                ) : (
                  <MenuButton
                    variant="primary"
                    idx="▶"
                    label={save.progress === 0 ? 'НАЧАТЬ СМЕНУ' : finished ? 'ПОВТОРИТЬ НОЧЬ 5' : 'ПРОДОЛЖИТЬ'}
                    sub={save.progress === 0 ? 'Ночь 1' : `Ночь ${nextNight} из 5`}
                    onClick={() => go(nextNight)}
                  />
                )}
                <MenuButton idx="01" label="ВЫБОР НОЧИ" sub={`Пройдено: ${Math.min(5, save.progress)} / 5`} onClick={() => { uiClick(); setView('nights'); }} />
                <MenuButton
                  idx="∞"
                  variant={endlessOpen ? undefined : 'locked'}
                  label="БЕСКОНЕЧНЫЙ РЕЖИМ"
                  sub={endlessOpen ? (bestStreak ? `Рекорд: ${bestStreak} ноч. подряд` : 'Ночи без конца, всё сложнее') : 'Откроется после концовки'}
                  icon={endlessOpen ? '›' : '🔒'}
                  onClick={() => {
                    if (endlessOpen) go(6);
                    else { uiDeny(); showHint(needEnding ? 'Сначала посмотрите финал' : 'Переживите 5 ночей и увидьте концовку'); }
                  }}
                />
                {finished && (
                  <MenuButton
                    idx="🎬"
                    variant={save.ending ? undefined : 'locked'}
                    label="КОНЦОВКА"
                    sub={save.ending ? 'Пересмотреть финальную сцену' : 'Недоступно'}
                    onClick={() => { if (save.ending) { uiClick(); onEnding(); } else { uiDeny(); } }}
                  />
                )}
                <MenuButton idx="?" label="УПРАВЛЕНИЕ И ИНФО" sub="ПК · телефон · Кеи" onClick={() => { uiClick(); setView('help'); }} />
              </div>

              <a className="mn-tg" href={TG_URL} target="_blank" rel="noopener noreferrer" onClick={() => uiClick()}>
                <span className="mn-tg-ico"><TgIcon /></span>
                <span className="mn-tg-txt">
                  <b>СЛЕДИТЬ ЗА РАЗРАБОТКОЙ</b>
                  <small>Telegram · t.me/zerthonalgames</small>
                </span>
                <span className="mn-tg-go">→</span>
              </a>

              <div className="mn-foot">
                {save.progress > 0 && (
                  <button
                    className="mn-link"
                    onClick={() => {
                      if (confirmReset) { onReset(); setConfirmReset(false); showHint('Прогресс сброшен'); }
                      else { setConfirmReset(true); showHint('Нажмите ещё раз, чтобы сбросить весь прогресс'); window.setTimeout(() => setConfirmReset(false), 3000); }
                    }}
                  >
                    {confirmReset ? '⚠ ТОЧНО СБРОСИТЬ?' : '↺ сбросить прогресс'}
                  </button>
                )}
                <span className="mn-rotate">↻ Лучше играть в горизонтальном режиме</span>
              </div>
            </div>
          )}

          {view === 'nights' && (
            <div className="mn-view" key="nights">
              <div className="mn-kicker">АРХИВ СМЕН</div>
              <h2 className="mn-h2">ВЫБОР НОЧИ</h2>
              <p className="mn-note">Ночи идут по сюжету: следующая открывается, только когда вы пережили предыдущую.</p>
              <div className="mn-nights">
                {NIGHTS.map((x) => {
                  const st = nightState(x.n);
                  return (
                    <button
                      key={x.n}
                      className={'mn-night mn-night-' + st}
                      onPointerEnter={(e) => e.pointerType === 'mouse' && st !== 'locked' && uiHover()}
                      onClick={() => {
                        if (st === 'locked') { uiDeny(); showHint(`Сначала переживите ночь ${x.n - 1}`); }
                        else go(x.n);
                      }}
                    >
                      <span className="mn-night-n">{x.n}</span>
                      <span className="mn-night-body">
                        <b>{x.title}</b>
                        <small>{x.desc}</small>
                      </span>
                      <span className="mn-night-st">{st === 'done' ? '✔' : st === 'locked' ? '🔒' : '▶'}</span>
                    </button>
                  );
                })}
                <button
                  className={'mn-night mn-night-endless ' + (endlessOpen ? 'mn-night-open' : 'mn-night-locked')}
                  onClick={() => {
                    if (endlessOpen) go(6);
                    else { uiDeny(); showHint('Откроется после 5 ночи и концовки'); }
                  }}
                >
                  <span className="mn-night-n">∞</span>
                  <span className="mn-night-body">
                    <b>Бесконечный режим</b>
                    <small>{endlessOpen ? 'Ночи 6, 7, 8… Сложность растёт.' : 'После концовки'}</small>
                  </span>
                  <span className="mn-night-st">{endlessOpen ? '▶' : '🔒'}</span>
                </button>
              </div>
              <button className="mn-back" onClick={() => { uiClick(); setView('main'); }}>← НАЗАД</button>
            </div>
          )}

          {view === 'help' && (
            <div className="mn-view" key="help">
              <div className="mn-kicker">ИНСТРУКТАЖ ОПЕРАТОРА</div>
              <h2 className="mn-h2">УПРАВЛЕНИЕ И ИНФО</h2>
              <div className="mn-help">
                <h3>🖥 КОМПЬЮТЕР</h3>
                <p><b>Мышь у краёв / A D / ← →</b> — поворот · <b>Q / E</b> — двери · <b>Z / C</b> — прожектор (держать) · <b>X</b> — заслонка · <b>F</b> — вспышка · <b>ПРОБЕЛ</b> — планшет · <b>1–5</b> — камеры · <b>L</b> — аудио-маяк</p>
                <h3>📱 ТЕЛЕФОН</h3>
                <p>Тяните по экрану или жмите <b>◀ ▶</b> — поворот. Кнопки <b>ДВЕРЬ</b>, <b>СВЕТ</b> (держать), <b>ЗАСЛОНКА</b>, <b>ВСПЫШКА</b>, а по центру внизу — <b>ПЛАНШЕТ</b> с камерами. Играйте в горизонтальном режиме.</p>
                <h3>🔑 КЕИ</h3>
                <p>Это просто жёлтые ключи с лицами. Они подражают голосам пропавшего экипажа.</p>
                <p><b>Кей №1</b> — левый коридор, левая дверь. <b>Кей №2</b> — правый коридор, быстрый, прячется в слепой зоне. <b>Тонкий Кей</b> — вентиляция: услышали скрежет — заслонка или вспышка. <b>Master Key</b> — просыпается, если долго не смотреть на CAM 04 или спамить маяком.</p>
                <h3>⚡ ЗАРЯД</h3>
                <p>Каждая дверь, свет и планшет жрут заряд реактора. Ноль процентов — и вас найдут в темноте.</p>
              </div>
              <a className="mn-tg mn-tg-small" href={TG_URL} target="_blank" rel="noopener noreferrer">
                <span className="mn-tg-ico"><TgIcon /></span>
                <span className="mn-tg-txt"><b>Новости, тесты и обновления</b><small>t.me/zerthonalgames</small></span>
                <span className="mn-tg-go">→</span>
              </a>
              <button className="mn-back" onClick={() => { uiClick(); setView('main'); }}>← НАЗАД</button>
            </div>
          )}
        </div>
      </div>

      <div className={'mn-hint' + (hint ? ' on' : '')}>{hint}</div>
      {needSound && !muted && <div className="mn-sound-tip">🔊 коснитесь экрана — включится звук</div>}
    </div>
  );
}
