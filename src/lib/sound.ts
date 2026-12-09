let ctx: AudioContext | null = null;
let bus: GainNode | null = null;
let muted = false;

try {
  muted = localStorage.getItem('jup_muted') === '1';
} catch {
  /* ignore */
}

export function getCtx(): AudioContext {
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx = new AC();
    bus = ctx.createGain();
    bus.gain.value = muted ? 0 : 1;
    bus.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function audioReady() {
  return !!ctx && ctx.state === 'running';
}

export function isMuted() {
  return muted;
}

export function setMuted(m: boolean) {
  muted = m;
  try {
    localStorage.setItem('jup_muted', m ? '1' : '0');
  } catch {
    /* ignore */
  }
  if (ctx && bus) bus.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, 0.05);
}

function out() {
  getCtx();
  return bus as GainNode;
}

function noiseBuf(c: AudioContext, sec = 2) {
  const n = c.sampleRate * sec;
  const b = c.createBuffer(1, n, c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

function env(g: GainNode, t: number, a: number, d: number, v: number) {
  g.gain.cancelScheduledValues(t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(v, 0.0002), t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}

function tone(f: number, type: OscillatorType, dur: number, vol: number, f2?: number, dest?: AudioNode, delay = 0) {
  const c = getCtx();
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = c.createGain();
  env(g, t, Math.min(0.01, dur / 3), dur, vol);
  o.connect(g);
  g.connect(dest || out());
  o.start(t);
  o.stop(t + dur + 0.1);
}

function noiseHit(dur: number, vol: number, type: BiquadFilterType, f: number, q = 1, delay = 0) {
  const c = getCtx();
  const t = c.currentTime + delay;
  const s = c.createBufferSource();
  s.buffer = noiseBuf(c, 1);
  s.loop = true;
  const fl = c.createBiquadFilter();
  fl.type = type;
  fl.frequency.value = f;
  fl.Q.value = q;
  const g = c.createGain();
  env(g, t, Math.min(0.01, dur / 3), dur, vol);
  s.connect(fl);
  fl.connect(g);
  g.connect(out());
  s.start(t);
  s.stop(t + dur + 0.1);
}

/* ---- UI-звуки ---- */
export function uiHover() {
  try {
    tone(780, 'sine', 0.07, 0.05, 1100);
  } catch {
    /* ignore */
  }
}
export function uiClick() {
  try {
    tone(1100, 'square', 0.05, 0.08);
    noiseHit(0.04, 0.12, 'highpass', 3000);
    tone(220, 'sine', 0.18, 0.18, 90);
  } catch {
    /* ignore */
  }
}
export function uiDeny() {
  try {
    tone(180, 'sawtooth', 0.18, 0.1, 110);
    tone(150, 'sawtooth', 0.18, 0.1, 90, undefined, 0.12);
  } catch {
    /* ignore */
  }
}
export function stinger() {
  try {
    tone(880, 'sawtooth', 0.7, 0.14, 1900);
    tone(932, 'sawtooth', 0.7, 0.12, 2100);
    noiseHit(0.4, 0.3, 'highpass', 2500, 0.6);
    tone(60, 'sine', 0.8, 0.5, 28);
  } catch {
    /* ignore */
  }
}
export function thud() {
  try {
    tone(120, 'sine', 0.6, 0.6, 30);
    noiseHit(0.25, 0.3, 'lowpass', 400);
  } catch {
    /* ignore */
  }
}
export function chord(notes: number[], vol = 0.1, dur = 5) {
  try {
    const c = getCtx();
    const dl = c.createDelay(1);
    dl.delayTime.value = 0.28;
    const fb = c.createGain();
    fb.gain.value = 0.4;
    dl.connect(fb);
    fb.connect(dl);
    dl.connect(out());
    notes.forEach((f, i) => {
      tone(f, 'sine', dur, vol, undefined, dl, i * 0.15);
      tone(f * 2.003, 'triangle', dur * 0.8, vol * 0.4, undefined, dl, i * 0.15);
    });
  } catch {
    /* ignore */
  }
}

export function speak(text: string, lang = 'en-US', pitch = 0.1, rate = 0.75, volume = 0.7) {
  try {
    if (!('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    u.pitch = pitch;
    u.rate = rate;
    u.volume = muted ? 0 : volume;
    const v = speechSynthesis.getVoices().find((x) => x.lang && x.lang.indexOf(lang.slice(0, 2)) === 0);
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  } catch {
    /* ignore */
  }
}

/* ---- Эмбиент (меню / катсцена) ---- */
export interface Ambient {
  stop: () => void;
  intensity: (v: number) => void;
}

export function createAmbient(base = 55, withPings = true): Ambient {
  const c = getCtx();
  const master = c.createGain();
  master.gain.value = 0;
  master.gain.linearRampToValueAtTime(0.75, c.currentTime + 3);
  master.connect(out());

  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 220;
  lp.connect(master);
  const nodes: (OscillatorNode | AudioBufferSourceNode)[] = [];
  [[1, 'sawtooth'], [1.007, 'sawtooth'], [1.5, 'triangle'], [0.5, 'sine'], [2.0, 'sine']].forEach(([m, type], i) => {
    const o = c.createOscillator();
    o.type = type as OscillatorType;
    o.frequency.value = base * (m as number);
    const g = c.createGain();
    g.gain.value = i === 4 ? 0.05 : 0.22;
    o.connect(g);
    g.connect(lp);
    o.start();
    nodes.push(o);
  });
  const lfo = c.createOscillator();
  lfo.frequency.value = 0.08;
  const lg = c.createGain();
  lg.gain.value = 90;
  lfo.connect(lg);
  lg.connect(lp.frequency);
  lfo.start();
  nodes.push(lfo);

  // дыхание станции — шум
  const ns = c.createBufferSource();
  ns.buffer = noiseBuf(c, 3);
  ns.loop = true;
  const nf = c.createBiquadFilter();
  nf.type = 'lowpass';
  nf.frequency.value = 380;
  const ng = c.createGain();
  ng.gain.value = 0.12;
  ns.connect(nf);
  nf.connect(ng);
  ng.connect(master);
  ns.start();
  nodes.push(ns);

  // эхо для «пингов»
  const dl = c.createDelay(2);
  dl.delayTime.value = 0.42;
  const fb = c.createGain();
  fb.gain.value = 0.5;
  const dlp = c.createBiquadFilter();
  dlp.type = 'lowpass';
  dlp.frequency.value = 1800;
  dl.connect(dlp);
  dlp.connect(fb);
  fb.connect(dl);
  dlp.connect(master);

  let alive = true;
  let timer: ReturnType<typeof setTimeout>;
  const scale = [1, 1.2, 1.5, 1.8, 2, 2.4, 3];
  const ping = () => {
    if (!alive) return;
    const t = c.currentTime;
    const f = base * 4 * scale[Math.floor(Math.random() * scale.length)];
    const o = c.createOscillator();
    o.type = 'sine';
    o.frequency.value = f;
    const g = c.createGain();
    env(g, t, 0.05, 2.4, 0.09);
    o.connect(g);
    g.connect(dl);
    g.connect(master);
    o.start(t);
    o.stop(t + 2.6);
    timer = setTimeout(ping, 1800 + Math.random() * 3800);
  };
  if (withPings) timer = setTimeout(ping, 1200);

  return {
    stop() {
      alive = false;
      clearTimeout(timer);
      master.gain.cancelScheduledValues(c.currentTime);
      master.gain.setTargetAtTime(0, c.currentTime, 0.25);
      setTimeout(() => {
        nodes.forEach((n) => {
          try {
            n.stop();
          } catch {
            /* ignore */
          }
        });
        master.disconnect();
      }, 1500);
    },
    intensity(v: number) {
      master.gain.setTargetAtTime(0.75 * v, c.currentTime, 0.4);
      lp.frequency.setTargetAtTime(160 + 380 * v, c.currentTime, 0.6);
    }
  };
}
