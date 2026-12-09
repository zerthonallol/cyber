// @ts-nocheck
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { buildKeyModel, makeJupiter, makeStars, buildStation, glowSprite } from '../game/models.js';

/** Полноэкранная 3D-сцена фона меню. */
export default function MenuScene() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    } catch {
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setClearColor(0x03020a);

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x03020a, 30, 90);
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 400);
    camera.position.set(0, 0, 10);

    // свет
    scene.add(new THREE.AmbientLight(0x3a4468, 0.9));
    const key = new THREE.DirectionalLight(0xfff0d0, 0.85);
    key.position.set(-4, 5, 8);
    scene.add(key);
    const rim = new THREE.PointLight(0x5a8cff, 1.4, 40);
    rim.position.set(8, 3, -4);
    scene.add(rim);
    const warm = new THREE.PointLight(0xff8a3a, 0.9, 30);
    warm.position.set(6, -5, 3);
    scene.add(warm);

    // фон
    const stars = makeStars(1800, 220, 1.6);
    scene.add(stars);
    const stars2 = makeStars(300, 200, 2.8, 0xffe9b0);
    scene.add(stars2);

    // Юпитер
    const jup = makeJupiter(17, new THREE.Vector3(-0.55, 0.35, 0.8));
    jup.position.set(15, -10, -30);
    jup.rotation.z = -0.12;
    scene.add(jup);
    const halo = glowSprite(0xff9a50, 62);
    halo.position.copy(jup.position).add(new THREE.Vector3(-1, 1, 0.5));
    halo.material.opacity = 0.22;
    scene.add(halo);

    // станция
    const station = buildStation();
    station.scale.setScalar(0.85);
    station.position.set(4.2, 5.6, -18);
    station.rotation.set(0.35, 0.5, 0.15);
    scene.add(station);

    // главный герой — жёлтый ключ с лицом
    const mascot = new THREE.Group();
    const hero = buildKeyModel('alpha', { phong: true });
    mascot.add(hero);
    scene.add(mascot);
    const heroGlow = glowSprite(0xffc810, 7);
    heroGlow.position.set(0, 1.7, -0.6);
    heroGlow.material.opacity = 0.28;
    hero.add(heroGlow);

    // мелкие ключи вдалеке
    const minis: { m: THREE.Group; spin: THREE.Vector3; drift: number; base: THREE.Vector3 }[] = [];
    const types = ['alpha', 'beta', 'skel', 'master'];
    for (let i = 0; i < 16; i++) {
      const m = buildKeyModel(types[i % 4], { phong: true });
      m.userData.inner.position.y = -0.8;
      const sc = 0.45 + Math.random() * 0.7;
      m.scale.setScalar(sc);
      const base = new THREE.Vector3((Math.random() - 0.5) * 34, (Math.random() - 0.5) * 16, -8 - Math.random() * 18);
      m.position.copy(base);
      m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      scene.add(m);
      minis.push({ m, spin: new THREE.Vector3((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.4), drift: Math.random() * 10, base });
    }

    // пылинки рядом с камерой
    const dustN = 160;
    const dp = new Float32Array(dustN * 3);
    for (let i = 0; i < dustN; i++) {
      dp[i * 3] = (Math.random() - 0.5) * 22;
      dp[i * 3 + 1] = (Math.random() - 0.5) * 14;
      dp[i * 3 + 2] = Math.random() * 9 - 3;
    }
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
    const dust = new THREE.Points(dg, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, color: 0xffd86a, transparent: true, opacity: 0.55 }));
    scene.add(dust);

    // раскладка
    const layout = { x: 3.4, y: -2.2, s: 2.3 };
    const resize = () => {
      const w = window.innerWidth, h = window.innerHeight, a = w / h;
      renderer.setSize(w, h, false);
      camera.aspect = a;
      if (a < 0.85) {
        camera.fov = 60;
        layout.x = 0.5;
        layout.y = 0.9;
        layout.s = 1.15;
      } else {
        camera.fov = 45;
        const halfW = Math.tan((22.5 * Math.PI) / 180) * 10 * a;
        layout.x = halfW * 0.46;
        layout.y = -2.3;
        layout.s = a < 1.5 ? 1.8 : 2.3;
      }
      camera.updateProjectionMatrix();
    };
    resize();
    window.addEventListener('resize', resize);

    const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
    const onMove = (e: PointerEvent) => {
      mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
      mouse.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', onMove);

    let raf = 0;
    const clock = new THREE.Clock();
    let blinkT = 2;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, clock.getDelta());
      const t = clock.elapsedTime;
      mouse.sx += (mouse.x - mouse.sx) * Math.min(1, dt * 4);
      mouse.sy += (mouse.y - mouse.sy) * Math.min(1, dt * 4);

      camera.position.x = mouse.sx * 0.7;
      camera.position.y = -mouse.sy * 0.45;
      camera.lookAt(0, 0, 0);

      stars.rotation.y = t * 0.004;
      stars2.rotation.y = -t * 0.006;
      jup.userData.mat.uniforms.off.value = t * 0.003;
      jup.rotation.y = 0.0;
      halo.material.opacity = 0.2 + Math.sin(t * 0.6) * 0.03;
      station.rotation.y = 0.5 + Math.sin(t * 0.12) * 0.25;
      station.userData.ring.rotation.x = t * 0.25;
      station.userData.beacon.material.opacity = Math.sin(t * 3) > 0.6 ? 1 : 0.15;

      // талисман
      mascot.position.set(layout.x, layout.y + Math.sin(t * 1.3) * 0.16, 0);
      mascot.scale.setScalar(layout.s);
      hero.rotation.y = mouse.sx * 0.65 + Math.sin(t * 0.5) * 0.08;
      hero.rotation.x = mouse.sy * 0.12;
      hero.rotation.z = Math.sin(t * 0.9) * 0.05;
      const u = hero.userData;
      u.look(mouse.sx * 1.1 - Math.sin(hero.rotation.y) * 0.3, -mouse.sy * 1.1);
      blinkT -= dt;
      if (blinkT < 0) blinkT = 2 + Math.random() * 3;
      u.eyes.scale.y = blinkT < 0.12 ? 0.08 : 1;
      u.head.rotation.z = Math.sin(t * 2) * 0.05;

      minis.forEach((k, i) => {
        k.m.rotation.x += k.spin.x * dt;
        k.m.rotation.y += k.spin.y * dt;
        k.m.rotation.z += k.spin.z * dt;
        k.m.position.y = k.base.y + Math.sin(t * 0.4 + k.drift) * 0.7;
        k.m.position.x = k.base.x + Math.cos(t * 0.25 + k.drift) * 0.6;
        k.m.userData.wobble(t, i);
      });
      dust.rotation.y = t * 0.01;
      dust.position.y = Math.sin(t * 0.2) * 0.3;

      renderer.render(scene, camera);
    };
    tick();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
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

  return <canvas ref={ref} className="mn-canvas" />;
}
