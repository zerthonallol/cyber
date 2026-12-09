export const GAME_HTML = `
<canvas id="c"></canvas>
<div id="tint"></div>

<div id="hud">
  <div id="hudTL"><span class="rec">●</span> REC <span id="tc">00:00:00:00</span><br><span style="opacity:.8">2011-11-14 // JUPITER ORBITAL LOG</span><div id="camTitle"></div></div>
  <div id="hudTR"><div id="nightLbl">НОЧЬ 1</div><div id="clock">12 AM</div></div>
  <div id="hudBL"><div id="pw">ЗАРЯД РЕАКТОРА: <b id="pwv">100</b>%</div><div>НАГРУЗКА: <span id="ubars"></span></div></div>
  <div id="warn"></div>
  <div id="toast"></div>
  <div id="sub"></div>
  <div id="help"><b>ОБЗОР:</b> мышь у краёв / A D / ← →<br><b>Q / E</b> — дверь Л / П (красная кнопка)<br><b>Z / C</b> — прожектор Л / П (держать)<br><b>X</b> — заслонка вент. &nbsp; <b>F</b> — вспышка<br><b>ПРОБЕЛ</b> — планшет &nbsp; <b>1–5</b> — камеры<br><b>L</b> — аудио-маяк &nbsp; <b>H</b> — скрыть подсказку</div>
  <div id="tabletBar">▲ ПЛАНШЕТ ▲</div>

  <div id="touchUI">
    <div id="tTurn">
      <button class="tb tb-big" data-t="turnL" aria-label="Влево">◀</button>
      <button class="tb tb-big" data-t="turnR" aria-label="Вправо">▶</button>
    </div>
    <div id="tActs">
      <button class="tb tb-red" data-t="doorL"><i>🚪</i>ДВЕРЬ Л</button>
      <button class="tb tb-red" data-t="doorR"><i>🚪</i>ДВЕРЬ П</button>
      <button class="tb tb-yel" data-t="hatch"><i>🛠</i>ЗАСЛОНКА</button>
      <button class="tb tb-wht" data-t="lightL"><i>💡</i>СВЕТ Л</button>
      <button class="tb tb-wht" data-t="lightR"><i>💡</i>СВЕТ П</button>
      <button class="tb tb-blu" data-t="flash"><i>⚡</i>ВСПЫШКА</button>
    </div>
  </div>

  <div id="camui">
    <div id="camHint"><span class="pc-only">1–5: камера · L: аудио-маяк · ПРОБЕЛ: опустить планшет</span><span class="touch-only">Выберите камеру · «Маяк» отвлекает Кеев</span></div>
    <div id="camMap">
      <svg viewBox="0 0 230 185"><g stroke="#6f9" stroke-width="2" fill="none"><path d="M115 23 L40 85"/><path d="M115 23 L115 85"/><path d="M115 85 L190 85"/><path d="M40 85 L115 150"/><path d="M190 85 L115 150"/><path d="M190 23 L115 150" stroke-dasharray="4 4"/></g></svg>
      <button class="cb" data-cam="1" style="left:91px;top:8px">01</button>
      <button class="cb" data-cam="2" style="left:16px;top:70px">02</button>
      <button class="cb" data-cam="4" style="left:91px;top:70px">04</button>
      <button class="cb" data-cam="3" style="left:166px;top:70px">03</button>
      <button class="cb" data-cam="5" style="left:166px;top:8px">05</button>
      <div class="you">РУБКА</div>
    </div>
    <button id="lureBtn"><i id="lureBar"></i><span>◉ АУДИО-МАЯК <span class="pc-only">[L]</span></span></button>
  </div>
</div>
<div id="tip"></div>

<div id="screen-brief" class="screen">
  <div class="recline">REC ● ИНСТРУКТАЖ ОПЕРАТОРА</div>
  <h2>ВЫ — ДЕЖУРНЫЙ ОПЕРАТОР РУБКИ</h2>
  <p>Экипаж исчез. По станции ходят «Кеи» — живые <b style="color:#ffd24a">жёлтые ключи с лицами</b>. Они подражают голосам пропавших. Дожить до 6:00 AM, пока хватает заряда реактора.</p>
  <div class="ctrl pc-only">
    <b>Мышь у краёв / A D / ← →</b><span>поворот головы (обзор ≈140°)</span>
    <b>Красная кнопка / Q, E</b><span>закрыть/открыть гермодверь (слева / справа)</span>
    <b>Белая кнопка / Z, C</b><span>ПРОЖЕКТОР коридора (держать) — подсветить окно</span>
    <b>Жёлтая / X · Синяя / F</b><span>заслонка вентиляции · вспышка в шахту</span>
    <b>ПРОБЕЛ или нижняя панель</b><span>планшет: камеры 1–5, кнопка «Аудио-маяк» (L)</span>
  </div>
  <div class="ctrl touch-only">
    <b>Тяните по экрану / ◀ ▶</b><span>поворот головы</span>
    <b>ДВЕРЬ Л / П</b><span>закрыть / открыть гермодверь</span>
    <b>СВЕТ Л / П (держать)</b><span>прожектор коридора — подсветить окно</span>
    <b>ЗАСЛОНКА · ВСПЫШКА</b><span>вентиляция и вспышка в шахту</span>
    <b>▲ ПЛАНШЕТ</b><span>камеры 1–5 и «Аудио-маяк»</span>
  </div>
  <div class="ctrl">
    <b style="color:#ffd24a">Кей №1</b><span>левый коридор → левая дверь</span>
    <b style="color:#ffd24a">Кей №2</b><span>правый коридор, быстрый, прячется в слепой зоне → правая дверь</span>
    <b style="color:#ffd24a">Тонкий Кей</b><span>вентиляция: услышали скрежет — заслонка или вспышка</span>
    <b style="color:#ffd24a">Master Key</b><span>просыпается, если долго не смотреть на CAM 04 или спамить маяком</span>
  </div>
  <button class="btn" id="btnGo">К ПОСТУ</button>
</div>

<div id="screen-card" class="screen"><h1 id="cardT">НОЧЬ 1</h1><h2 id="cardS">12:00 AM</h2></div>

<div id="screen-win" class="screen">
  <h1>6:00 AM — ВЫЖИЛ</h1>
  <h2 id="winSub">Связь восстановлена. Запись сохранена.</h2>
  <div class="nights"><button class="btn" id="btnNext">СЛЕДУЮЩАЯ НОЧЬ</button><button class="btn" id="btnEnd" style="display:none">ДАЛЕЕ ▶</button><button class="btn" id="btnWinMenu">МЕНЮ</button></div>
</div>

<div id="screen-lose" class="screen">
  <h1>SIGNAL LOST</h1>
  <h2 id="loseSub">ПОТЕРЯ СИГНАЛА // КЕИ ДОБРАЛИСЬ ДО РУБКИ</h2>
  <div class="nights"><button class="btn red" id="btnRetry">ПОВТОРИТЬ НОЧЬ</button><button class="btn" id="btnLoseMenu">МЕНЮ</button></div>
</div>

<div id="fx"><div id="scan"></div><div id="vig"></div><div id="roll"></div><canvas id="noise"></canvas><div id="flicker"></div></div>
`;
