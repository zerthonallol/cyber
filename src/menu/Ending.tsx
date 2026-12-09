// @ts-nocheck
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { buildKeyModel, makeJupiter, makeStars, buildStation, glowSprite, canvasTex } from '../game/models.js';
import { createAmbient, getCtx, stinger, thud, chord, speak, uiClick } from '../lib/sound';
import { TG_URL } from './Menu';
import './menu.css';

/* ───────────────────────── тайминг ───────────────────────── */
// границы кадров (сек): космос, коридор, криосон, шлюз, визор, финал
const SH = [0, 11, 25, 44, 65, 77, 88];
const CHAP = [
  'ЕВРОПА-4 · ОРБИТА ЮПИТЕРА',
  'КОРИДОР А · 06:04 AM',
  'ОТСЕК КРИОСНА · КАПСУЛЫ 1–6',
  'ШЛЮЗ ЮПИТЕРА',
  'ДЕЖУРНЫЙ ОПЕРАТОР',
  '06:00 AM'
];
const SUBS: [number, number, string, boolean?][] = [
  [0.8, 3.2, '6:00 AM.'],
  [4.2, 3.4, 'Пятая ночь позади. Станция «Европа-4» всё ещё молчит.'],
  [8, 2.8, 'Связь с экипажем потеряна 14 ноября 2011 года.'],
  [12, 3.4, 'Пять ночей я смотрел в камеры и закрывал двери.'],
  [16, 3.2, 'Но так и не понял — чего они от нас хотят?'],
  [20, 4, 'Они не нападали. Они... звали.'],
  [26, 3.6, 'Отсек криосна. Шесть капсул. Шесть членов экипажа.'],
  [30.5, 3, 'Юпитер не убивает людей.'],
  [34, 3.4, 'Он переплавляет их. В ключи.'],
  [38.2, 5, 'SPEED. CASE. KAI. ROY. MIA. ELI. Они всё ещё здесь.'],
  [45, 3.6, 'Последний шлюз. Тот, что ведёт внутрь планеты.'],
  [49, 3.4, 'Master Key. Командир экипажа.'],
  [53, 4.6, '«Открой шлюз... это я... ключи... o algo...»', true],
  [58.4, 5.8, 'Он не охотился. Ему просто нужен был тот, кто повернёт ключ.'],
  [66, 3.6, 'Дежурный оператор. Единственный, кто так и не заснул.'],
  [70, 3.2, 'Я посмотрел на своё отражение в визоре...'],
  [73.6, 3.4, 'И отражение улыбнулось.', true],
  [78, 3.6, '6:00 AM. Смена окончена.'],
  [82, 4.4, 'Но ключи никогда не спят.', true]
];

const ease = (p: number) => p * p * (3 - 2 * p);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/* ───────────────────────── текстуры ───────────────────────── */
function drawKeyFace(x: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  const g = x.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
  g.addColorStop(0, '#fff2a0');
  g.addColorStop(1, '#e8a800');
  x.fillStyle = g;
  x.beginPath();
  x.arc(cx, cy, r, 0, 7);
  x.fill();
  x.strokeStyle = '#a87400';
  x.lineWidth = r * 0.08;
  x.stroke();
  [-1, 1].forEach((s) => {
    x.fillStyle = '#fff';
    x.beginPath();
    x.arc(cx + s * r * 0.37, cy - r * 0.15, r * 0.27, 0, 7);
    x.fill();
    x.fillStyle = '#000';
    x.beginPath();
    x.arc(cx + s * r * 0.37, cy - r * 0.12, r * 0.1, 0, 7);
    x.fill();
  });
  x.fillStyle = '#1a0500';
  x.beginPath();
  x.moveTo(cx - r * 0.62, cy + r * 0.25);
  x.quadraticCurveTo(cx, cy + r * 1.05, cx + r * 0.62, cy + r * 0.25);
  x.quadraticCurveTo(cx, cy + r * 0.45, cx - r * 0.62, cy + r * 0.25);
  x.fill();
  x.fillStyle = '#fffbe8';
  for (let i = 0; i < 7; i++) x.fillRect(cx - r * 0.5 + i * r * 0.17, cy + r * 0.3 + Math.sin((i / 6) * Math.PI) * r * 0.1, r * 0.11, r * 0.17);
}

function visorTexture(withKey: boolean) {
  return canvasTex(512, 512, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#2a1608');
    g.addColorStop(0.5, '#0d0805');
    g.addColorStop(1, '#1c1008');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    const r = x.createRadialGradient(150, 130, 5, 150, 130, 220);
    r.addColorStop(0, 'rgba(255,170,70,.95)');
    r.addColorStop(1, 'rgba(255,100,20,0)');
    x.fillStyle = r;
    x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(255,210,120,.45)';
    x.lineWidth = 12;
    x.beginPath();
    x.arc(390, 340, 150, 3.4, 5.6);
    x.stroke();
    if (withKey) drawKeyFace(x, 256, 270, 135);
    x.fillStyle = 'rgba(255,255,255,.13)';
    x.beginPath();
    x.ellipse(170, 105, 120, 36, -0.55, 0, 7);
    x.fill();
  });
}

function doorTexture() {
  return canvasTex(512, 512, (x, w, h) => {
    x.fillStyle = '#3d424c';
    x.beginPath();
    x.arc(256, 256, 256, 0, 7);
    x.fill();
    for (let i = 0; i < 2200; i++) {
      x.fillStyle = 'rgba(0,0,0,' + Math.random() * 0.12 + ')';
      x.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    x.strokeStyle = '#1c2026';
    x.lineWidth = 10;
    [225, 185, 145].forEach((rr) => {
      x.beginPath();
      x.arc(256, 256, rr, 0, 7);
      x.stroke();
    });
    x.lineWidth = 18;
    for (let i = 0; i < 48; i++) {
      x.strokeStyle = i % 2 ? '#e8b800' : '#16181c';
      x.beginPath();
      x.arc(256, 256, 244, (i / 48) * Math.PI * 2, ((i + 1) / 48) * Math.PI * 2);
      x.stroke();
    }
    x.fillStyle = '#ffc61a';
    x.beginPath();
    x.arc(256, 215, 52, 0, 7);
    x.fill();
    x.beginPath();
    x.moveTo(228, 250);
    x.lineTo(284, 250);
    x.lineTo(306, 400);
    x.lineTo(206, 400);
    x.closePath();
    x.fill();
    x.fillStyle = '#2a1500';
    x.beginPath();
    x.arc(256, 215, 30, 0, 7);
    x.fill();
    x.beginPath();
    x.moveTo(240, 240);
    x.lineTo(272, 240);
    x.lineTo(286, 380);
    x.lineTo(226, 380);
    x.closePath();
    x.fill();
    x.fillStyle = '#ddd';
    x.font = 'bold 26px Courier New';
    x.textAlign = 'center';
    x.fillText('ШЛЮЗ · JUPITER', 256, 450);
  });
}

function swirlTexture() {
  return canvasTex(512, 512, (x, w, h) => {
    const g = x.createRadialGradient(256, 256, 10, 256, 256, 256);
    g.addColorStop(0, '#fff4c8');
    g.addColorStop(0.25, '#ffb04a');
    g.addColorStop(0.6, '#d8501a');
    g.addColorStop(1, '#5a1a08');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    for (let k = 0; k < 90; k++) {
      x.strokeStyle = 'rgba(' + (k % 2 ? '255,230,170' : '120,30,5') + ',' + (0.06 + Math.random() * 0.12) + ')';
      x.lineWidth = 2 + Math.random() * 7;
      x.beginPath();
      const a0 = Math.random() * 7, rr0 = 20 + Math.random() * 230;
      for (let s = 0; s < 30; s++) {
        const a = a0 + s * 0.09, rr = rr0 + s * 2.5;
        x.lineTo(256 + Math.cos(a) * rr, 256 + Math.sin(a) * rr);
      }
      x.stroke();
    }
  });
}

function textPlane(text: string, w: number, h: number, color = '#cfe', bg = '#0b0f12', cw = 512, ch = 128) {
  const t = canvasTex(cw, ch, (x, W, H) => {
    x.fillStyle = bg;
    x.fillRect(0, 0, W, H);
    x.strokeStyle = color;
    x.lineWidth = 6;
    x.strokeRect(5, 5, W - 10, H - 10);
    x.fillStyle = color;
    x.font = 'bold ' + Math.floor(H * 0.46) + 'px Courier New';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(text, W / 2, H / 2 + 3);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t }));
}

/* ───────────────────────── астронавт ───────────────────────── */
function buildAstronaut(visorTex: THREE.Texture) {
  const g = new THREE.Group();
  const white = new THREE.MeshPhongMaterial({ color: 0xe2e6ec, shininess: 45, specular: 0x777777 });
  const grey = new THREE.MeshPhongMaterial({ color: 0x8a93a1, shininess: 30 });
  const orange = new THREE.MeshPhongMaterial({ color: 0xff7a1a, shininess: 25 });
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = g) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  add(new THREE.BoxGeometry(0.58, 0.74, 0.36), white, 0, 1.2, 0);
  add(new THREE.BoxGeometry(0.32, 0.22, 0.05), grey, 0, 1.3, 0.2);
  add(new THREE.BoxGeometry(0.06, 0.06, 0.03), new THREE.MeshBasicMaterial({ color: 0x40ff80 }), -0.08, 1.3, 0.23);
  add(new THREE.BoxGeometry(0.06, 0.06, 0.03), new THREE.MeshBasicMaterial({ color: 0xff3030 }), 0.08, 1.3, 0.23);
  add(new THREE.BoxGeometry(0.6, 0.07, 0.38), orange, 0, 0.9, 0);
  add(new THREE.BoxGeometry(0.46, 0.64, 0.26), grey, 0, 1.27, -0.3);
  const legs: THREE.Group[] = [];
  const arms: THREE.Group[] = [];
  [-1, 1].forEach((sx) => {
    const l = new THREE.Group();
    l.position.set(sx * 0.15, 0.88, 0);
    g.add(l);
    add(new THREE.CylinderGeometry(0.125, 0.105, 0.78, 10), white, 0, -0.39, 0, l);
    add(new THREE.BoxGeometry(0.21, 0.13, 0.36), grey, 0, -0.8, 0.06, l);
    legs.push(l);
    const a = new THREE.Group();
    a.position.set(sx * 0.38, 1.5, 0);
    g.add(a);
    add(new THREE.CylinderGeometry(0.085, 0.07, 0.62, 8), white, 0, -0.3, 0, a);
    add(new THREE.SphereGeometry(0.095, 10, 8), grey, 0, -0.64, 0, a);
    add(new THREE.SphereGeometry(0.09, 10, 8), orange, 0, 0, 0, a);
    arms.push(a);
  });
  add(new THREE.TorusGeometry(0.2, 0.05, 8, 20), grey, 0, 1.6, 0).rotation.x = Math.PI / 2;
  const helmet = add(new THREE.SphereGeometry(0.28, 28, 20), white, 0, 1.88, 0);
  const visorMat = new THREE.MeshPhongMaterial({ map: visorTex, shininess: 160, specular: 0xffffff, emissive: 0x1a0d00 });
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.285, 32, 24, Math.PI / 2 - 0.95, 1.9, Math.PI / 2 - 0.62, 1.3), visorMat);
  visor.position.set(0, 1.88, 0);
  g.add(visor);
  add(new THREE.BoxGeometry(0.1, 0.06, 0.1), orange, 0, 2.16, 0.04);
  g.userData = { legs, arms, helmet, visorMat, visor };
  return g;
}

function walkPose(a: THREE.Group, t: number, amt = 1) {
  const u = a.userData;
  const s = Math.sin(t * 5.2);
  u.legs[0].rotation.x = s * 0.55 * amt;
  u.legs[1].rotation.x = -s * 0.55 * amt;
  u.arms[0].rotation.x = -s * 0.4 * amt;
  u.arms[1].rotation.x = s * 0.4 * amt;
}

/* ───────────────────────── сеты ───────────────────────── */
function buildCorridor() {
  const g = new THREE.Group();
  g.position.set(0, 0, 300);
  const L = 48;
  const shell = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.2, L), new THREE.MeshLambertMaterial({ color: 0x5a6572, side: THREE.BackSide }));
  shell.position.set(0, 1.6, -L / 2 + 3);
  g.add(shell);
  const ribM = new THREE.MeshLambertMaterial({ color: 0x252b34 });
  for (let z = 2; z > -L + 4; z -= 2.4) {
    const a = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 0.22), ribM);
    a.position.set(0, 3.13, z);
    g.add(a);
    [-1, 1].forEach((s) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.2, 0.22), ribM);
      b.position.set(s * 1.6, 1.6, z);
      g.add(b);
    });
  }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(1.5, L), new THREE.MeshLambertMaterial({ color: 0x2b3037 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.012, -L / 2 + 3);
  g.add(floor);
  [-1, 1].forEach((s) => {
    const ln = new THREE.Mesh(new THREE.PlaneGeometry(0.09, L), new THREE.MeshBasicMaterial({ color: 0xe0ae00 }));
    ln.rotation.x = -Math.PI / 2;
    ln.position.set(s * 0.8, 0.015, -L / 2 + 3);
    g.add(ln);
  });
  const strips: THREE.Mesh[] = [];
  for (let z = -2; z > -L + 6; z -= 6) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 0.28), new THREE.MeshBasicMaterial({ color: 0xdff0ff }));
    s.position.set(0, 3.12, z);
    g.add(s);
    strips.push(s);
  }
  const lights: THREE.PointLight[] = [];
  [-4, -16, -28, -40].forEach((z) => {
    const l = new THREE.PointLight(0xbcd4ff, 1.0, 14);
    l.position.set(0, 2.8, z);
    g.add(l);
    lights.push(l);
  });
  // дверь криосна
  const doorM = new THREE.MeshLambertMaterial({ color: 0x5d6874 });
  const door = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.7, 0.2), doorM);
  door.position.set(0, 1.35, -43.6);
  g.add(door);
  const sign = textPlane('КРИОСОН', 2.2, 0.55, '#6cf');
  sign.position.set(0, 2.95, -43.45);
  g.add(sign);
  const glow = new THREE.PointLight(0x66ccff, 0, 12);
  glow.position.set(0, 1.6, -42);
  g.add(glow);
  const glowPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.2), new THREE.MeshBasicMaterial({ color: 0x9fe4ff }));
  glowPlane.position.set(0, 1.6, -44.5);
  g.add(glowPlane);
  // ключи, наблюдающие из стен
  const watchers: THREE.Group[] = [];
  [[-1.15, -12], [1.15, -20], [-1.15, -28], [1.15, -35]].forEach(([x, z], i) => {
    const k = buildKeyModel(['alpha', 'beta', 'skel', 'alpha'][i], { phong: true });
    k.position.set(x, 0, z);
    k.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2;
    k.scale.setScalar(0.9);
    g.add(k);
    watchers.push(k);
  });
  const astro = buildAstronaut(visorTexture(false));
  astro.rotation.y = Math.PI;
  const lamp = new THREE.PointLight(0xfff2dc, 1.3, 11);
  lamp.position.set(0, 1.7, 1.1);
  astro.add(lamp);
  g.add(astro);
  return { g, strips, lights, door, glow, glowPlane, watchers, astro };
}

function buildCryo() {
  const g = new THREE.Group();
  g.position.set(0, 0, 600);
  const shell = new THREE.Mesh(new THREE.BoxGeometry(30, 6.4, 18), new THREE.MeshLambertMaterial({ color: 0x4c5764, side: THREE.BackSide }));
  shell.position.set(0, 3.2, -2);
  g.add(shell);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 18), new THREE.MeshPhongMaterial({ color: 0x20262e, shininess: 70, specular: 0x334455 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.01, -2);
  g.add(floor);
  const metal = new THREE.MeshPhongMaterial({ color: 0x77828f, shininess: 40 });
  const dark = new THREE.MeshLambertMaterial({ color: 0x1d2229 });
  const glassMat = new THREE.MeshPhongMaterial({ color: 0xa5dcff, transparent: true, opacity: 0.2, shininess: 120, specular: 0xffffff, emissive: 0x0a2a3d, depthWrite: false });
  const names = ['SPEED', 'CASE', 'KAI', 'ROY', 'MIA', 'ELI'];
  const keys: THREE.Group[] = [];
  const types = ['alpha', 'beta', 'master', 'alpha', 'skel', 'beta'];
  for (let i = 0; i < 6; i++) {
    const x = -7.5 + i * 3;
    const pod = new THREE.Group();
    pod.position.set(x, 0, -5);
    g.add(pod);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.1, 0.4, 20), metal);
    base.position.y = 0.2;
    pod.add(base);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 3.0, 20, 1, true), glassMat);
    glass.position.y = 1.9;
    pod.add(glass);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 0.88, 0.4, 20), metal);
    top.position.y = 3.6;
    pod.add(top);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.04, 8, 30), new THREE.MeshBasicMaterial({ color: i === 2 ? 0xff4030 : 0x5ce0ff }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.42;
    pod.add(ring);
    const pl = textPlane(names[i], 1.5, 0.38, i === 2 ? '#f66' : '#6cf');
    pl.position.set(0, 4.1, 0.2);
    pod.add(pl);
    const k = buildKeyModel(types[i], { phong: true });
    k.scale.setScalar(i === 2 ? 0.95 : 0.88);
    k.position.set(0, 0.5, 0);
    k.rotation.y = (Math.random() - 0.5) * 0.4;
    pod.add(k);
    keys.push(k);
  }
  const pipeM = new THREE.MeshLambertMaterial({ color: 0x3a424c });
  [-2.5, 2.5].forEach((z) => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 30, 10), pipeM);
    p.rotation.z = Math.PI / 2;
    p.position.set(0, 5.9, z - 2);
    g.add(p);
  });
  const cons = new THREE.Mesh(new THREE.BoxGeometry(3, 0.9, 1.1), dark);
  cons.position.set(10, 0.45, -1);
  g.add(cons);
  const lights: THREE.PointLight[] = [];
  [-8, 0, 8].forEach((x) => {
    const l = new THREE.PointLight(0x66ccff, 1.15, 17);
    l.position.set(x, 4.8, -1);
    g.add(l);
    lights.push(l);
  });
  const red = new THREE.PointLight(0xff3020, 0.6, 14);
  red.position.set(-2.5, 3.0, 3);
  g.add(red);
  const astro = buildAstronaut(visorTexture(false));
  astro.position.set(-1.5, 0, 1.4);
  astro.rotation.y = Math.PI + 0.15;
  const lamp = new THREE.PointLight(0xfff2dc, 0.9, 9);
  lamp.position.set(0, 1.8, 1.1);
  astro.add(lamp);
  g.add(astro);
  return { g, keys, red, lights, astro };
}

function buildHall() {
  const g = new THREE.Group();
  g.position.set(0, 0, 900);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 10.5, 48, 1, true), new THREE.MeshLambertMaterial({ color: 0x434b57, side: THREE.BackSide }));
  wall.position.y = 5.2;
  g.add(wall);
  const ribM = new THREE.MeshLambertMaterial({ color: 0x20252d });
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.4, 10.5, 0.4), ribM);
    r.position.set(Math.cos(a) * 11.8, 5.2, Math.sin(a) * 11.8);
    g.add(r);
  }
  const floor = new THREE.Mesh(new THREE.CircleGeometry(12, 48), new THREE.MeshPhongMaterial({ color: 0x1b1f26, shininess: 80, specular: 0x553322 }));
  floor.rotation.x = -Math.PI / 2;
  g.add(floor);
  [3, 6, 9].forEach((r) => {
    const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 6, 64), new THREE.MeshBasicMaterial({ color: 0xff7a2a }));
    t.rotation.x = Math.PI / 2;
    t.position.y = 0.03;
    g.add(t);
  });
  const ceil = new THREE.Mesh(new THREE.CircleGeometry(12, 48), new THREE.MeshLambertMaterial({ color: 0x2a3038 }));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = 10.5;
  g.add(ceil);

  // шлюз
  const DZ = -11;
  const swirl = new THREE.Mesh(new THREE.CircleGeometry(4.0, 48), new THREE.MeshBasicMaterial({ map: swirlTexture() }));
  swirl.position.set(0, 4.5, DZ - 0.3);
  g.add(swirl);
  const frame = new THREE.Mesh(new THREE.TorusGeometry(4.15, 0.38, 14, 64), new THREE.MeshPhongMaterial({ color: 0xd9a200, shininess: 70, specular: 0xffdd88, emissive: 0x2a1c00 }));
  frame.position.set(0, 4.5, DZ);
  g.add(frame);
  const dTex = doorTexture();
  const dMat = new THREE.MeshPhongMaterial({ map: dTex, shininess: 40, side: THREE.DoubleSide });
  const halfR = new THREE.Mesh(new THREE.CircleGeometry(4.0, 48, -Math.PI / 2, Math.PI), dMat);
  const halfL = new THREE.Mesh(new THREE.CircleGeometry(4.0, 48, Math.PI / 2, Math.PI), dMat);
  [halfR, halfL].forEach((h) => {
    h.position.set(0, 4.5, DZ + 0.02);
    g.add(h);
  });
  const doorGlow = glowSprite(0xff8a30, 22);
  doorGlow.position.set(0, 4.5, DZ + 1);
  doorGlow.material.opacity = 0.0;
  g.add(doorGlow);
  const doorLight = new THREE.PointLight(0xff7a2a, 0.5, 40);
  doorLight.position.set(0, 4.5, DZ + 3);
  g.add(doorLight);
  const keyLight = new THREE.PointLight(0xffd060, 1.1, 18);
  keyLight.position.set(0, 7, 0);
  g.add(keyLight);
  const fill = new THREE.PointLight(0x7a9cff, 0.6, 22);
  fill.position.set(-6, 3, 6);
  g.add(fill);

  const master = buildKeyModel('master', { phong: true });
  master.scale.setScalar(3.1);
  master.position.set(0, 0.8, -5);
  g.add(master);
  const astro = buildAstronaut(visorTexture(false));
  astro.position.set(0, 0, 2.6);
  astro.rotation.y = Math.PI;
  const lamp = new THREE.PointLight(0xfff2dc, 0.8, 9);
  lamp.position.set(0, 1.7, 1.0);
  astro.add(lamp);
  g.add(astro);
  return { g, swirl, halfR, halfL, doorGlow, doorLight, master, astro, frame };
}

function buildVisorSet(texA: THREE.Texture, texB: THREE.Texture) {
  const g = new THREE.Group();
  g.position.set(0, 0, 1200);
  const astro = buildAstronaut(texA);
  g.add(astro);
  const l1 = new THREE.PointLight(0xff8a3a, 1.8, 14);
  l1.position.set(-2.2, 2.6, 3.2);
  g.add(l1);
  const l2 = new THREE.PointLight(0x5a8cff, 0.9, 14);
  l2.position.set(2.6, 2.0, 2.4);
  g.add(l2);
  const l3 = new THREE.PointLight(0xffffff, 0.35, 8);
  l3.position.set(0, 3, 3);
  g.add(l3);
  // фон-дымка
  const bg = glowSprite(0xff6a20, 14);
  bg.position.set(-1.5, 1.8, -3.5);
  bg.material.opacity = 0.35;
  g.add(bg);
  return { g, astro, texA, texB };
}

/* ───────────────────────── компонент ───────────────────────── */
interface Props {
  firstTime: boolean;
  onDone: () => void;
}

export default function Ending({ firstTime, onDone }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const fadeRef = useRef<HTMLDivElement>(null);
  const [sub, setSub] = useState<{ t: string; key?: boolean }>({ t: '' });
  const [chap, setChap] = useState({ t: CHAP[0], on: true });
  const [ended, setEnded] = useState(false);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    const canvas = ref.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    } catch {
      doneRef.current();
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setClearColor(0x000000);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 600);
    scene.add(new THREE.AmbientLight(0x3d4766, 0.55));

    /* космос */
    const space = new THREE.Group();
    scene.add(space);
    space.add(makeStars(2200, 380, 1.8));
    const jup = makeJupiter(48, new THREE.Vector3(-0.7, 0.35, 0.65));
    jup.position.set(55, -16, -150);
    space.add(jup);
    const jh = glowSprite(0xff9a50, 150);
    jh.position.copy(jup.position).add(new THREE.Vector3(-3, 3, 5));
    jh.material.opacity = 0.2;
    space.add(jh);
    const station = buildStation();
    station.scale.setScalar(1.8);
    station.position.set(0, 0, -30);
    station.rotation.set(0.25, 0.4, 0.05);
    space.add(station);
    const sun = new THREE.PointLight(0xfff0d8, 1.7, 0);
    sun.position.set(-70, 40, 40);
    space.add(sun);
    const swarm: { k: THREE.Group; a: number; free: THREE.Vector3; spin: THREE.Vector3; q: THREE.Quaternion }[] = [];
    for (let i = 0; i < 18; i++) {
      const k = buildKeyModel(['alpha', 'beta', 'skel', 'master'][i % 4], { phong: true });
      k.userData.inner.position.y = -0.9;
      k.scale.setScalar(0.9 + Math.random() * 0.5);
      const a = (i / 18) * Math.PI * 2;
      const free = new THREE.Vector3((Math.random() - 0.5) * 36, (Math.random() - 0.5) * 14, -30 + (Math.random() - 0.5) * 24);
      k.position.copy(free);
      k.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      space.add(k);
      swarm.push({ k, a, free, spin: new THREE.Vector3((Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.3), q: new THREE.Quaternion() });
    }

    const corr = buildCorridor();
    const cryo = buildCryo();
    const hall = buildHall();
    const texA = visorTexture(false), texB = visorTexture(true);
    const vis = buildVisorSet(texA, texB);
    [corr.g, cryo.g, hall.g, vis.g].forEach((s) => scene.add(s));
    const groups = [space, corr.g, cryo.g, hall.g, vis.g, space];

    const resize = () => {
      const w = window.innerWidth, h = window.innerHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    window.addEventListener('resize', resize);

    /* аудио */
    let amb: ReturnType<typeof createAmbient> | null = null;
    try {
      getCtx();
      amb = createAmbient(49);
    } catch {
      /* ignore */
    }
    const AMB = [0.6, 0.8, 0.9, 1.1, 1.2, 0.7];

    const events: [number, () => void][] = [
      [25.3, () => thud()],
      [33.8, () => stinger()],
      [49.0, () => thud()],
      [53.0, () => speak('Keys... open the airlock... it is me... o algo...', 'en-US', 0.05, 0.6, 0.8)],
      [60.6, () => chord([110, 164.8, 220, 277.2], 0.1, 6)],
      [73.6, () => stinger()],
      [78.0, () => chord([220, 261.6, 329.6, 440], 0.07, 9)]
    ];
    const fired = new Set<number>();

    const tmpV = new THREE.Vector3();
    const tmpO = new THREE.Object3D();
    const lookAt = new THREE.Vector3();
    let curShot = -1;
    let lastSub = '';
    let lastChap = -1;
    let finished = false;
    let blink = 0;

    const setShot = (i: number) => {
      curShot = i;
      [space, corr.g, cryo.g, hall.g, vis.g].forEach((g) => (g.visible = false));
      groups[i].visible = true;
      scene.background = new THREE.Color(0x000000);
      amb?.intensity(AMB[i]);
      setChap({ t: CHAP[i], on: true });
      lastChap = i;
    };

    const start = performance.now();
    let raf = 0;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const t = Math.min(SH[6], (performance.now() - start) / 1000);
      let si = 0;
      for (let i = 0; i < 6; i++) if (t >= SH[i]) si = i;
      if (si !== curShot) setShot(si);
      const lt = t - SH[si], dur = SH[si + 1] - SH[si], p = lt / dur;
      const T = performance.now() / 1000;
      const OZ = [0, 300, 600, 900, 1200, 0][si];

      // события
      events.forEach(([et, fn], idx) => {
        if (t >= et && !fired.has(idx)) {
          fired.add(idx);
          fn();
        }
      });

      // затемнение
      const f = Math.min(1, lt / 0.9, (dur - lt) / (si === 5 ? 1.6 : 0.9));
      if (fadeRef.current) fadeRef.current.style.opacity = String(1 - clamp(f, 0, 1));
      if (lt > 4 && lastChap === si) {
        lastChap = -2;
        setChap((c) => ({ ...c, on: false }));
      }

      // субтитры
      let cur = '';
      let key = false;
      for (const s of SUBS) if (t >= s[0] && t < s[0] + s[1]) { cur = s[2]; key = !!s[3]; }
      if (cur !== lastSub) {
        lastSub = cur;
        setSub({ t: cur, key });
      }

      const roll = (a: number) => camera.rotateZ(a);

      if (si === 0 || si === 5) {
        // ──────── космос ────────
        station.userData.ring.rotation.x = T * 0.3;
        station.userData.beacon.material.opacity = Math.sin(T * 3) > 0.5 ? 1 : 0.15;
        jup.userData.mat.uniforms.off.value = T * 0.002;
        if (si === 0) {
          const e = ease(p);
          camera.position.set(lerp(-16, -6.5, e), lerp(6, 1.6, e), lerp(2, -12.5, e));
          camera.fov = 50;
          lookAt.set(0, 0.2, -30);
          station.rotation.y = 0.4 + p * 0.35;
        } else {
          const e = ease(p);
          camera.position.set(lerp(-5, -17, e), lerp(1.4, 6.5, e), lerp(-14, 6, e));
          camera.fov = 55;
          lookAt.set(0, 0, -30);
          station.rotation.y = 0.75 + p * 0.1;
        }
        camera.updateProjectionMatrix();
        camera.lookAt(lookAt);
        roll(Math.sin(T * 0.3) * 0.02);
        const form = si === 5 ? ease(clamp((lt - 0.5) / 5, 0, 1)) : 0;
        swarm.forEach((s, i) => {
          const a = s.a + T * 0.12;
          const R = 12 + (i % 3) * 1.8;
          const orbit = tmpV.set(Math.cos(a) * R, Math.sin(s.a * 3) * 2.2, -30 + Math.sin(a) * R * 0.8);
          const fx = s.free.x + Math.cos(T * 0.2 + i) * 0.8, fy = s.free.y + Math.sin(T * 0.3 + i) * 0.8;
          s.k.position.set(lerp(fx, orbit.x, form), lerp(fy, orbit.y, form), lerp(s.free.z, orbit.z, form));
          if (form < 0.02) {
            s.k.rotation.x += s.spin.x * 0.016;
            s.k.rotation.y += s.spin.y * 0.016;
            s.k.rotation.z += s.spin.z * 0.016;
          } else {
            tmpO.position.copy(s.k.position);
            tmpO.lookAt(camera.position);
            s.k.quaternion.slerp(tmpO.quaternion, 0.04 + form * 0.05);
          }
          s.k.userData.wobble(T, i);
          s.k.userData.eyes.scale.y = Math.sin(T * 1.3 + i * 3) > 0.985 ? 0.1 : 1;
        });
      } else if (si === 1) {
        // ──────── коридор ────────
        const walk = clamp(lt / 13.2, 0, 1);
        const az = -0.5 - walk * 36;
        corr.astro.position.set(Math.sin(T * 2.6) * 0.03, Math.abs(Math.sin(T * 5.2)) * 0.04, az);
        walkPose(corr.astro, T);
        const shake = 0.012;
        camera.position.set(0.4 + Math.sin(T * 0.7) * 0.15, 1.85 + Math.sin(T * 5.2) * 0.02, az + 3.4 + OZ);
        camera.fov = 55;
        camera.updateProjectionMatrix();
        lookAt.set(Math.sin(T * 0.5) * 0.1, 1.6 + Math.sin(T * 5.2) * 0.02, az - 3 + OZ);
        camera.position.x += (Math.random() - 0.5) * shake;
        lookAt.y += (Math.random() - 0.5) * shake;
        camera.lookAt(lookAt);
        // мерцающий свет
        corr.strips.forEach((s, i) => {
          const off = Math.sin(T * 17 + i * 5) > 0.93 || (lt > 6 && Math.sin(T * 9 + i) > 0.9);
          (s.material as THREE.MeshBasicMaterial).color.setHex(off ? 0x303844 : 0xdff0ff);
        });
        corr.lights.forEach((l, i) => (l.intensity = Math.sin(T * 13 + i * 3) > 0.9 ? 0.2 : 1.0));
        // ключи-наблюдатели
        corr.watchers.forEach((k, i) => {
          const dz = corr.astro.position.z - k.position.z;
          const dx = corr.astro.position.x - k.position.x;
          const near = Math.abs(dz) < 14 || corr.astro.position.z < k.position.z;
          const target = near ? Math.atan2(dx, dz) : k.position.x < 0 ? Math.PI / 2 : -Math.PI / 2;
          k.rotation.y += (target - k.rotation.y) * 0.05;
          k.userData.wobble(T, i);
          k.userData.eyes.scale.y = Math.sin(T * 1.2 + i * 2) > 0.985 ? 0.1 : 1;
          k.userData.inner.position.y = Math.abs(Math.sin(T * 2 + i)) * 0.04;
        });
        // дверь открывается
        const open = ease(clamp((lt - 9.5) / 3.5, 0, 1));
        corr.door.position.y = 1.35 + open * 2.6;
        corr.glow.intensity = open * 2.2;
      } else if (si === 2) {
        // ──────── криосон ────────
        const e = ease(p);
        const cx = lerp(-9.5, 7.5, e);
        camera.position.set(cx, 1.75 + Math.sin(T * 0.6) * 0.04, lerp(4.4, 3.1, p) + OZ);
        camera.fov = 56;
        camera.updateProjectionMatrix();
        lookAt.set(cx + lerp(3.5, -1.5, e), 2.0, -5 + OZ);
        camera.lookAt(lookAt);
        roll(Math.sin(T * 0.25) * 0.012);
        walkPose(cryo.astro, T, 0);
        cryo.astro.userData.arms[0].rotation.x = -0.35;
        cryo.astro.userData.arms[1].rotation.x = -0.35;
        cryo.red.intensity = Math.sin(T * 4) > 0 ? 0.9 : 0.15;
        cryo.lights.forEach((l, i) => (l.intensity = Math.sin(T * 11 + i * 2) > 0.95 ? 0.3 : 1.15));
        cryo.keys.forEach((k, i) => {
          const wx = cryo.g.position.x + -7.5 + i * 3;
          const dx = camera.position.x - wx;
          const dz = camera.position.z - (cryo.g.position.z - 5);
          const prox = clamp(1 - Math.abs(dx) / 7, 0, 1);
          const ang = Math.atan2(dx, dz) * (0.5 + prox * 0.5);
          k.rotation.y += (ang - k.rotation.y) * 0.06;
          k.position.y = 0.55 + Math.sin(T * 0.9 + i) * 0.1;
          k.rotation.z = Math.sin(T * 0.7 + i) * 0.06;
          k.userData.look(clamp(dx * 0.2, -1, 1), 0);
          if (prox < 0.3) k.userData.wobble(T, i);
          k.userData.eyes.scale.y = Math.sin(T * 1.1 + i * 2.3) > 0.985 ? 0.1 : 1;
        });
      } else if (si === 3) {
        // ──────── шлюз ────────
        const e = ease(p);
        camera.position.set(lerp(3.0, 0.5, e) + Math.sin(T * 0.4) * 0.1, lerp(1.2, 1.75, e), lerp(8.6, 5.2, e) + OZ);
        camera.fov = lerp(54, 46, e);
        camera.updateProjectionMatrix();
        lookAt.set(0, lerp(3.4, 3.0, e), -5 + OZ);
        const open = ease(clamp((lt - 16.5) / 3.5, 0, 1));
        if (open > 0) {
          camera.position.x += (Math.random() - 0.5) * 0.03 * open;
          camera.position.y += (Math.random() - 0.5) * 0.03 * open;
        }
        camera.lookAt(lookAt);
        hall.swirl.rotation.z = T * 0.35;
        hall.swirl.scale.setScalar(1 + Math.sin(T * 1.2) * 0.02);
        hall.halfR.position.x = open * 4.2;
        hall.halfL.position.x = -open * 4.2;
        hall.doorGlow.material.opacity = open * 0.9;
        hall.doorLight.intensity = 0.5 + open * 3.2;
        // Мастер-ключ
        const m = hall.master;
        m.position.y = 0.9 + Math.sin(T * 0.8) * 0.18;
        m.position.x = Math.sin(T * 0.3) * 0.3;
        const mu = m.userData;
        const awake = clamp((lt - 3) / 2.5, 0, 1);
        mu.eyes.scale.y = lt < 3 ? 0.08 : Math.sin(T * 1.2) > 0.985 ? 0.1 : 1 * awake + 0.08 * (1 - awake);
        mu.look(0, -0.4 * awake);
        m.rotation.y = Math.sin(T * 0.4) * 0.12;
        mu.head.rotation.z = Math.sin(T * 1.7) * 0.06;
        const mouth = mu.head.children[mu.head.children.length - 1];
        const speaking = t > 53 && t < 57.6;
        mouth.scale.y = speaking ? 1 + Math.abs(Math.sin(T * 13)) * 0.55 : 1;
        mouth.scale.x = speaking ? 1 + Math.abs(Math.sin(T * 9)) * 0.1 : 1;
        // астронавт стоит и смотрит
        walkPose(hall.astro, T, 0);
        hall.astro.userData.arms[0].rotation.x = Math.sin(T * 1.3) * 0.04;
        hall.astro.position.y = Math.sin(T * 1.1) * 0.005;
        hall.astro.rotation.y = Math.PI;
        if (lt > 9 && lt < 13) hall.astro.rotation.y = Math.PI + Math.sin((lt - 9) * 0.8) * 0.05;
      } else if (si === 4) {
        // ──────── визор ────────
        const e = ease(p);
        camera.position.set(Math.sin(T * 0.3) * 0.12, lerp(2.0, 1.9, e), lerp(4.6, 1.15, e) + OZ);
        camera.fov = lerp(42, 34, e);
        camera.updateProjectionMatrix();
        lookAt.set(0, 1.88, OZ);
        camera.lookAt(lookAt);
        const u = vis.astro.userData;
        u.legs.forEach((l: THREE.Group) => (l.rotation.x = 0));
        u.arms.forEach((a: THREE.Group, i: number) => (a.rotation.x = Math.sin(T * 1.2 + i) * 0.03));
        vis.astro.rotation.y = Math.sin(T * 0.4) * 0.06 + (lt > 8.5 ? 0 : 0);
        const revealed = t >= 73.6;
        const flash = revealed ? clamp(1 - (t - 73.6) * 2.2, 0, 1) : 0;
        u.visorMat.map = revealed ? vis.texB : vis.texA;
        u.visorMat.needsUpdate = true;
        u.visorMat.emissive.setRGB(0.1 + flash * 0.9, 0.05 + flash * 0.6, flash * 0.2);
        // подмигивание отражения
        if (revealed) {
          blink -= 0.016;
        }
      }

      renderer.render(scene, camera);

      if (t >= SH[6] && !finished) {
        finished = true;
        setEnded(true);
        amb?.intensity(0.5);
      }
    };
    frame();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      amb?.stop();
      try {
        speechSynthesis.cancel();
      } catch {
        /* ignore */
      }
      scene.traverse((o: any) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          const ms = Array.isArray(o.material) ? o.material : [o.material];
          ms.forEach((m: any) => {
            if (m.map) m.map.dispose();
            m.dispose();
          });
        }
      });
      renderer.dispose();
      renderer.forceContextLoss();
    };
  }, []);

  return (
    <div className="en-root">
      <canvas ref={ref} className="en-canvas" />
      <div className="en-vig" />
      <div className="en-grain" />
      <div className="en-bar top" />
      <div className="en-bar bot" />
      <div className="en-chap" style={{ opacity: chap.on ? 1 : 0 }}>{chap.t}</div>
      <div className={'en-sub' + (sub.key ? ' key' : '')} style={{ opacity: sub.t ? 1 : 0 }}>{sub.t}</div>
      <div className="en-fade" ref={fadeRef} />
      {!ended && (
        <button className="en-skip" onClick={() => { uiClick(); doneRef.current(); }}>
          ПРОПУСТИТЬ ▶▶
        </button>
      )}
      {ended && (
        <div className="en-end">
          <h1>
            ИНЦИДЕНТ НА ЮПИТЕРЕ 2011
            <em>КОНЕЦ?</em>
          </h1>
          <p>Ключи не исчезли с рассветом. Они просто ждут следующей смены. Следите за разработкой — продолжение уже в пути.</p>
          {firstTime && <div className="en-unl">∞ ОТКРЫТ БЕСКОНЕЧНЫЙ РЕЖИМ</div>}
          <div className="en-btns">
            <a className="en-btn tg" href={TG_URL} target="_blank" rel="noopener noreferrer">
              ✈ СЛЕДИТЬ ЗА РАЗРАБОТКОЙ · @zerthonalgames
            </a>
            <button className="en-btn" onClick={() => { uiClick(); doneRef.current(); }}>В МЕНЮ</button>
          </div>
        </div>
      )}
    </div>
  );
}
