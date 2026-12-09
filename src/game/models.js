// @ts-nocheck
import * as THREE from 'three';

export function canvasTex(w, h, fn) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  fn(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}

/* ---------- лицо ключа (рот) ---------- */
const mouthCache = {};
function mouthTexture(type) {
  if (mouthCache[type]) return mouthCache[type];
  const t = canvasTex(256, 128, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    x.lineJoin = 'round';
    x.lineCap = 'round';
    if (type === 'beta') {
      // орущий рот «О»
      x.fillStyle = '#1a0500';
      x.beginPath();
      x.ellipse(w / 2, h / 2, 46, 52, 0, 0, 7);
      x.fill();
      x.fillStyle = '#c4242a';
      x.beginPath();
      x.ellipse(w / 2, h / 2 + 22, 30, 20, 0, 0, 7);
      x.fill();
      x.fillStyle = '#fff';
      x.fillRect(w / 2 - 28, h / 2 - 48, 56, 14);
    } else if (type === 'skel') {
      // кривая шовная улыбка
      x.strokeStyle = '#1a0500';
      x.lineWidth = 9;
      x.beginPath();
      x.moveTo(20, 50);
      x.quadraticCurveTo(w / 2, 120, w - 20, 44);
      x.stroke();
      x.lineWidth = 5;
      for (let i = 0; i < 9; i++) {
        const px = 34 + i * 23;
        x.beginPath();
        x.moveTo(px, 56 + Math.sin(i * 0.7) * 22 - 14);
        x.lineTo(px + 6, 56 + Math.sin(i * 0.7) * 22 + 22);
        x.stroke();
      }
    } else {
      // широкая тупая ухмылка с зубами
      x.fillStyle = '#1a0500';
      x.beginPath();
      x.moveTo(14, 36);
      x.quadraticCurveTo(w / 2, 150, w - 14, 36);
      x.quadraticCurveTo(w / 2, 62, 14, 36);
      x.fill();
      x.fillStyle = '#fffbe8';
      const n = type === 'master' ? 9 : 7;
      for (let i = 0; i < n; i++) {
        const px = 40 + (i * (w - 80)) / (n - 1);
        const ph = 40 + 28 * Math.sin((i / (n - 1)) * Math.PI);
        x.fillRect(px - 9, ph - 4, 18, 22 + (i % 2) * 6);
      }
    }
  });
  mouthCache[type] = t;
  return t;
}

/**
 * Монстр «Кей» — просто жёлтый ключ с лицом.
 * Интерфейс userData совместим с игровым движком.
 */
export function buildKeyModel(type, opts = {}) {
  const thin = type === 'skel';
  const r = thin ? 0.3 : 0.42;
  const headY = thin ? 1.72 : 1.55;
  const shaftW = thin ? 0.09 : 0.15;
  const gold = opts.phong
    ? new THREE.MeshPhongMaterial({ color: 0xffcc10, specular: 0x6a5000, shininess: 40, emissive: 0x2a1c00 })
    : new THREE.MeshLambertMaterial({ color: 0xffcc10, emissive: 0x4a3800 });
  const rimMat = opts.phong
    ? new THREE.MeshPhongMaterial({ color: 0xd9a200, specular: 0x554000, shininess: 40, emissive: 0x201400 })
    : new THREE.MeshLambertMaterial({ color: 0xd9a200, emissive: 0x2a1c00 });
  const black = new THREE.MeshBasicMaterial({ color: 0x0a0300 });

  const g = new THREE.Group();
  const inner = new THREE.Group();
  g.add(inner);

  // стержень
  const shaftTop = headY - r + 0.06;
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(shaftW, shaftTop - 0.04, 0.1), gold);
  shaft.position.set(0, 0.04 + (shaftTop - 0.04) / 2, 0);
  inner.add(shaft);
  const collar = new THREE.Mesh(new THREE.BoxGeometry(shaftW + 0.1, 0.07, 0.13), rimMat);
  collar.position.set(0, shaftTop - 0.14, 0);
  inner.add(collar);
  const collar2 = collar.clone();
  collar2.position.y = shaftTop - 0.3;
  inner.add(collar2);

  // бородка (зубцы)
  const legs = new THREE.Group();
  inner.add(legs);
  [[0.1, 0.1], [0.3, 0.14], [0.5, 0.1], [0.66, 0.16]].forEach(([y, len]) => {
    const t = new THREE.Mesh(new THREE.BoxGeometry(len + 0.02, 0.1, 0.1), gold);
    t.position.set(shaftW / 2 + len / 2 - 0.01, y, 0);
    legs.add(t);
  });
  const tip = new THREE.Mesh(new THREE.BoxGeometry(shaftW, 0.06, 0.1), rimMat);
  tip.position.set(0, 0.05, 0);
  legs.add(tip);

  // «руки» нужны только для совместимости анимаций (невидимые)
  const arms = [new THREE.Group(), new THREE.Group()];
  arms.forEach((a, i) => {
    a.position.set(i ? 0.1 : -0.1, 1.0, 0);
    inner.add(a);
  });

  // голова-диск
  const head = new THREE.Group();
  head.position.y = headY;
  inner.add(head);
  const discGeo = new THREE.CylinderGeometry(r, r, 0.14, 40);
  discGeo.rotateX(Math.PI / 2);
  head.add(new THREE.Mesh(discGeo, gold));
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 8, 48), rimMat);
  head.add(rim);
  const hang = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.025, 8, 16), rimMat);
  hang.position.set(0, r + 0.065, 0);
  head.add(hang);

  // глаза
  const eyes = new THREE.Group();
  eyes.position.set(0, r * 0.2, 0.07);
  head.add(eyes);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfdfdf2 });
  const pupils = [];
  [-1, 1].forEach((sx) => {
    const eg = new THREE.Group();
    eg.position.set(sx * r * 0.37, 0, 0);
    eyes.add(eg);
    const w = new THREE.Mesh(new THREE.SphereGeometry(r * (type === 'skel' ? 0.3 : 0.27), 18, 14), eyeMat);
    w.scale.z = 0.4;
    eg.add(w);
    const p = new THREE.Mesh(new THREE.SphereGeometry(r * (type === 'skel' ? 0.07 : 0.1), 12, 10), black);
    p.position.set(0, 0, r * 0.1);
    p.scale.z = 0.5;
    eg.add(p);
    pupils.push(p);
  });
  // брови (злые)
  if (type === 'alpha' || type === 'master') {
    [-1, 1].forEach((sx) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(r * 0.55, 0.06, 0.05), black);
      b.position.set(sx * r * 0.37, r * 0.36, 0.05);
      b.rotation.z = -sx * 0.45;
      eyes.add(b);
    });
  }
  // рот
  const mouth = new THREE.Mesh(
    new THREE.PlaneGeometry(r * 1.25, r * 0.62),
    new THREE.MeshBasicMaterial({ map: mouthTexture(type), transparent: true })
  );
  mouth.position.set(0, -r * 0.4, 0.075);
  head.add(mouth);

  const baseP = r * 0.1;
  const look = (x, y) => {
    pupils.forEach((p, i) => {
      p.position.x = x * baseP;
      p.position.y = y * baseP;
    });
  };
  const wobble = (t, seed) => {
    const a = Math.sin(t * 1.7 + seed) * 0.8,
      b = Math.cos(t * 1.1 + seed * 2) * 0.6;
    pupils[0].position.x = a * baseP;
    pupils[0].position.y = b * baseP;
    pupils[1].position.x = -a * baseP * 0.8;
    pupils[1].position.y = b * baseP * 0.9;
  };

  g.userData = { inner, legs, arms, head, eyes, pose: 'stand', headY, thin, pupils, look, wobble, radius: r };
  g.traverse((o) => o.layers.enable(1));
  return g;
}

/* ---------- Юпитер ---------- */
export function makeJupiterTexture() {
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const t = canvasTex(1024, 512, (x, w, h) => {
    const pal = [[214, 176, 132], [168, 112, 72], [236, 214, 178], [140, 88, 58], [224, 190, 150], [190, 130, 86], [246, 232, 206], [120, 80, 60]];
    const bandAt = (y) => clamp(0.5 + 0.5 * Math.sin(y * 0.055) * 0.6 + 0.25 * Math.sin(y * 0.17 + 1.3) + 0.15 * Math.sin(y * 0.41 + 2), 0, 0.999);
    for (let y = 0; y < h; y++) {
      const v = bandAt(y) * (pal.length - 1), i = Math.floor(v), f = v - i, a = pal[i], b = pal[i + 1];
      x.fillStyle = 'rgb(' + Math.round(lerp(a[0], b[0], f)) + ',' + Math.round(lerp(a[1], b[1], f)) + ',' + Math.round(lerp(a[2], b[2], f)) + ')';
      x.fillRect(0, y, w, 1);
    }
    for (let i = 0; i < 900; i++) {
      const px = Math.random() * w, py = Math.random() * h, rw = rnd(20, 120), rh = rnd(1, 4), light = Math.random() < 0.5;
      x.fillStyle = light ? 'rgba(255,240,215,.10)' : 'rgba(70,40,20,.12)';
      [0, -w, w].forEach((o) => { x.beginPath(); x.ellipse(px + o, py, rw, rh, 0, 0, 7); x.fill(); });
    }
    const gx = 300, gy = 330, gr = x.createRadialGradient(gx, gy, 4, gx, gy, 70);
    gr.addColorStop(0, 'rgba(170,40,20,1)');
    gr.addColorStop(0.6, 'rgba(200,80,40,.95)');
    gr.addColorStop(1, 'rgba(200,100,60,0)');
    x.save(); x.translate(gx, gy); x.scale(1.8, 1); x.translate(-gx, -gy); x.fillStyle = gr; x.beginPath(); x.arc(gx, gy, 70, 0, 7); x.fill(); x.restore();
    x.strokeStyle = 'rgba(255,230,200,.35)'; x.lineWidth = 3; x.beginPath(); x.ellipse(gx, gy, 135, 52, 0, 0, 7); x.stroke();
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

let jupTexShared = null;
export function makeJupiter(radius, lightDir) {
  if (!jupTexShared) jupTexShared = makeJupiterTexture();
  const ld = lightDir || new THREE.Vector3(0.6, 0.25, 0.75);
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: jupTexShared }, off: { value: 0 }, ld: { value: ld.clone().normalize() }, amb: { value: 0.09 } },
    vertexShader:
      'varying vec2 vUv;varying vec3 vN;void main(){vUv=uv;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:
      'uniform sampler2D map;uniform float off;uniform vec3 ld;uniform float amb;varying vec2 vUv;varying vec3 vN;void main(){vec3 n=normalize(vN);vec3 c=texture2D(map,vec2(vUv.x+off,vUv.y)).rgb;float d=max(dot(n,ld),0.0);float rim=pow(1.0-max(n.z,0.0),3.0);gl_FragColor=vec4(c*(amb+d*1.15)+vec3(0.35,0.18,0.08)*rim*0.35,1.0);}'
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 40), mat);
  m.userData.mat = mat;
  return m;
}

export function makeStars(n, radius, size, color) {
  const p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const u = Math.random() * 2 - 1, t = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u);
    p[i * 3] = r * Math.cos(t) * radius;
    p[i * 3 + 1] = u * radius;
    p[i * 3 + 2] = r * Math.sin(t) * radius;
  }
  const gg = new THREE.BufferGeometry();
  gg.setAttribute('position', new THREE.BufferAttribute(p, 3));
  return new THREE.Points(gg, new THREE.PointsMaterial({ size: size || 1.7, sizeAttenuation: false, color: color || 0xffffff, fog: false }));
}

export function glowSprite(color, scale) {
  const t = canvasTex(64, 64, (x) => {
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.3, 'rgba(255,255,255,.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false }));
  s.scale.set(scale, scale, 1);
  return s;
}

/* ---------- орбитальная станция «Европа-4» ---------- */
export function buildStation() {
  const g = new THREE.Group();
  const metal = new THREE.MeshPhongMaterial({ color: 0x8a95a3, specular: 0x556677, shininess: 40 });
  const darkM = new THREE.MeshPhongMaterial({ color: 0x38414d, shininess: 20 });
  const panelTex = canvasTex(128, 256, (x, w, h) => {
    x.fillStyle = '#0b1a3a'; x.fillRect(0, 0, w, h);
    x.strokeStyle = '#4a74c0'; x.lineWidth = 2;
    for (let i = 0; i <= w; i += 16) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, h); x.stroke(); }
    for (let j = 0; j <= h; j += 16) { x.beginPath(); x.moveTo(0, j); x.lineTo(w, j); x.stroke(); }
  });
  const panelMat = new THREE.MeshPhongMaterial({ map: panelTex, color: 0xaabbdd, specular: 0x6688cc, shininess: 60, emissive: 0x050a18 });

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 3.4, 20), metal);
  hub.rotation.z = Math.PI / 2;
  g.add(hub);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.85, 24, 18), metal);
  g.add(core);
  [-1, 1].forEach((s) => {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.62, 0.5, 16), darkM);
    cap.rotation.z = Math.PI / 2;
    cap.position.x = s * 1.85;
    g.add(cap);
  });

  // вращающееся кольцо
  const ringG = new THREE.Group();
  g.add(ringG);
  ringG.rotation.y = Math.PI / 2; // кольцо вокруг оси X
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.26, 14, 56), metal);
  ringG.add(ring);
  const winMat = new THREE.MeshBasicMaterial({ color: 0xffd36a });
  const winMat2 = new THREE.MeshBasicMaterial({ color: 0x7ad8ff });
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.1), i % 5 === 0 ? winMat2 : winMat);
    w.position.set(Math.cos(a) * 2.3, Math.sin(a) * 2.3, 0.22);
    w.rotation.z = a;
    ringG.add(w);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.3, 6), darkM);
    sp.position.set(Math.cos(a) * 1.15, Math.sin(a) * 1.15, 0);
    sp.rotation.z = a - Math.PI / 2;
    ringG.add(sp);
  }

  // солнечные панели
  [-1, 1].forEach((s) => {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), darkM);
    arm.rotation.z = Math.PI / 2;
    arm.position.x = s * 3.0;
    g.add(arm);
    [-1, 1].forEach((k) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.04, 1.15), panelMat);
      p.position.set(s * (3.1 + (k > 0 ? 1.0 : 0)), 0.0, 0);
      p.position.x = s * 3.8 + (k * 0) ;
      p.position.z = k * 0.65;
      p.rotation.y = 0;
      g.add(p);
    });
  });

  // антенна
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 6), darkM);
  mast.position.set(0, 1.3, 0);
  g.add(mast);
  const dish = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.25, 18, 1, true), new THREE.MeshPhongMaterial({ color: 0xdddddd, side: THREE.DoubleSide }));
  dish.position.set(0, 2.1, 0);
  g.add(dish);
  const beacon = glowSprite(0xff3030, 0.5);
  beacon.position.set(0, 2.2, 0);
  g.add(beacon);

  g.userData = { ring: ringG, beacon };
  return g;
}
