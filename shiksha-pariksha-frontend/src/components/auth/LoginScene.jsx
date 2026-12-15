import { useEffect, useRef } from 'react';
import * as THREE from 'three';

/*
 * Full-screen 3D exam desk behind the login: a pencil, a ticking stopwatch, a graduation cap,
 * a stack of books, tumbling A/B/C/D answer tiles, glossy answer bubbles, a paper plane looping
 * through the scene and a slow drift of chalk dust.
 * Objects are anchored to the page itself: the story text (.lp-story-body), the OMR sheet
 * (.omr) and the sign-in card (.lp-card) are measured, and each object sits in the gap between
 * them or peeks out from behind their edges, so text, card and scene read as one picture.
 * Loaded lazily, desktop only. Follows the pointer gently, stops when the tab is hidden and
 * renders one still frame for reduced motion.
 */

const OPT = { A: '#6366F1', B: '#0EA5E9', C: '#F59E0B', D: '#EC4899' };

/* Anchors in page pixels, from L = { W, H, S: story rect, O: OMR rect, C: card rect, gx: middle of the gap }. */
// Few, deliberate pieces. The pencil and stopwatch belong to the OMR sheet (the pencil leans in
// as if filling it); cap, books and the B tile peek from behind the card. The middle stays clear.
const BUBBLES = [
  // colour, radius, z, anchor
  [OPT.C, 0.18, -0.8, (L) => [L.C.right + 52, L.C.top + L.C.height * 0.42]],
  [OPT.D, 0.12, -1.2, (L) => [L.C.left + L.C.width * 0.66, L.C.top - 40]],
  [OPT.A, 0.1, -1.6, (L) => [L.S.left + L.S.width * 0.62, L.S.top - 34]],
  [OPT.D, 0.13, -1.4, (L) => [L.O.right - 40, L.O.bottom + 30]],
  [OPT.B, 0.09, -1.8, (L) => [L.gx - 70, L.H * 0.93]],
];

const TILES = [
  // letter, scale, z, anchor
  ['B', 0.42, -1.2, (L) => [L.C.left + 44, L.C.top - 40]],
];

const std = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.45, ...opts });

function makePencil() {
  const g = new THREE.Group();
  const hex = 6;
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 3.6, hex), std('#F6B92B', { roughness: 0.42, flatShading: true })));

  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.305, 0.305, 0.08, hex), std('#2E2A72', { flatShading: true }));
  stripe.position.y = 1.05;
  g.add(stripe);

  const wood = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.75, hex), std('#EBC9A0', { roughness: 0.8, flatShading: true }));
  wood.rotation.x = Math.PI;
  wood.position.y = -2.175;
  g.add(wood);

  const lead = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.24, 12), std('#26243A', { roughness: 0.35, metalness: 0.4 }));
  lead.rotation.x = Math.PI;
  lead.position.y = -2.43;
  g.add(lead);

  const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.315, 0.315, 0.38, 24), std('#CDD1DC', { roughness: 0.28, metalness: 0.85 }));
  ferrule.position.y = 1.99;
  g.add(ferrule);

  const eraser = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.42, 24), std('#F48FB1', { roughness: 0.9 }));
  eraser.position.y = 2.39;
  g.add(eraser);
  return g;
}

function makeStopwatch() {
  const g = new THREE.Group();
  const metal = std('#CFD3E0', { roughness: 0.25, metalness: 0.9 });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.66, 0.2, 48), std('#4F46E5', { roughness: 0.3, metalness: 0.3 }));
  body.rotation.x = Math.PI / 2;
  g.add(body);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 12, 64), metal);
  rim.position.z = 0.1;
  g.add(rim);

  const face = new THREE.Mesh(new THREE.CircleGeometry(0.57, 48), std('#FFFDF8', { roughness: 0.6 }));
  face.position.z = 0.105;
  g.add(face);

  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.035, i % 3 === 0 ? 0.12 : 0.07, 0.01), std('#2E2A72'));
    tick.position.set(Math.sin(a) * 0.47, Math.cos(a) * 0.47, 0.11);
    tick.rotation.z = -a;
    g.add(tick);
  }

  // hands pivot at the centre: the geometry is shifted so its base sits on the axis
  const hand = (len, width, color) => {
    const geo = new THREE.BoxGeometry(width, len, 0.015);
    geo.translate(0, len / 2 - 0.05, 0);
    const m = new THREE.Mesh(geo, std(color, { roughness: 0.3 }));
    m.position.z = 0.12;
    g.add(m);
    return m;
  };
  const minute = hand(0.38, 0.05, '#221F57');
  const second = hand(0.48, 0.022, '#E11D48');
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 16), std('#E11D48'));
  pin.rotation.x = Math.PI / 2;
  pin.position.z = 0.135;
  g.add(pin);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 16), metal);
  stem.position.y = 0.74;
  g.add(stem);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.09, 24), metal);
  crown.position.y = 0.85;
  g.add(crown);
  const button = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 16), metal);
  button.position.set(0.5, 0.5, 0);
  button.rotation.z = -Math.PI / 4;
  g.add(button);

  g.userData = { minute, second };
  return g;
}

function makeCap() {
  const g = new THREE.Group();
  const ink = std('#1B1846', { roughness: 0.55 });
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.06, 1.3), ink);
  g.add(board);
  const skull = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.5, 0.36, 32), ink);
  skull.position.y = -0.2;
  g.add(skull);
  const gold = std('#F6B92B', { roughness: 0.35, metalness: 0.5 });
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), gold);
  knot.position.y = 0.05;
  g.add(knot);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.62, 8), gold);
  cord.rotation.z = Math.PI / 2;
  cord.position.set(0.31, 0.04, 0);
  g.add(cord);
  const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.07, 0.34, 12), gold);
  tassel.position.set(0.62, -0.14, 0);
  g.add(tassel);
  return g;
}

function makeBooks() {
  const g = new THREE.Group();
  const pages = std('#FFFDF5', { roughness: 0.9 });
  [['#047857', 0], ['#BE123C', 0.3], ['#4F46E5', 0.6]].forEach(([color, y], i) => {
    const book = new THREE.Group();
    book.add(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.28, 1.05), std(color, { roughness: 0.6 })));
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.21, 1.0), pages);
    p.position.set(0.05, 0, 0.04);
    book.add(p);
    book.position.y = y;
    book.rotation.y = [0.12, -0.18, 0.3][i];
    g.add(book);
  });
  return g;
}

function letterTexture(letter, color) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = color;
  x.fillRect(0, 0, 256, 256);
  x.fillStyle = '#FFFFFF';
  x.font = '800 168px "Plus Jakarta Sans", "Segoe UI", Arial, sans-serif';
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillText(letter, 128, 140);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeTile(letter) {
  const color = OPT[letter];
  const side = std(color, { roughness: 0.35 });
  const face = new THREE.MeshStandardMaterial({ map: letterTexture(letter, color), roughness: 0.35 });
  return new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.24), [side, side, side, side, face, face]);
}

function makePlane() {
  const geo = new THREE.BufferGeometry();
  // nose, left wing tip, back centre, right wing tip, keel
  const v = [0, 0, 1, -0.62, 0.05, -0.6, 0, 0, -0.6, 0.62, 0.05, -0.6, 0, -0.26, -0.6];
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  geo.setIndex([0, 2, 1, 0, 3, 2, 0, 2, 4]);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.7, side: THREE.DoubleSide, flatShading: true }));
}

function makeDust(count = 260) {
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    pos[i * 3] = (Math.random() - 0.5) * 16;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 10;
    pos[i * 3 + 2] = -4 + Math.random() * 5;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return new THREE.Points(geo, new THREE.PointsMaterial({ color: '#C7D2FE', size: 0.03, transparent: true, opacity: 0.4, depthWrite: false }));
}

export default function LoginScene() {
  const hostRef = useRef(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch {
      return undefined; // no WebGL: the page simply shows without the scene
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 60);
    camera.position.set(0, 0, 10);

    scene.add(new THREE.HemisphereLight('#E0E4FF', '#1B1846', 1.15));
    const key = new THREE.DirectionalLight('#FFFFFF', 2.2);
    key.position.set(-4, 5, 6);
    scene.add(key);
    const rim = new THREE.DirectionalLight('#A5B4FC', 2.4);
    rim.position.set(5, -2, -4);
    scene.add(rim);

    const world = new THREE.Group();
    scene.add(world);

    const dust = makeDust();
    world.add(dust);

    const pencil = makePencil();
    pencil.scale.setScalar(0.36);
    world.add(pencil);

    const watch = makeStopwatch();
    watch.scale.setScalar(0.42);
    world.add(watch);

    const cap = makeCap();
    cap.scale.setScalar(0.62);
    world.add(cap);

    const books = makeBooks();
    books.scale.setScalar(0.54);
    world.add(books);

    const plane = makePlane();
    plane.scale.setScalar(0.34);
    world.add(plane);

    const sphereGeo = new THREE.SphereGeometry(1, 40, 28);
    const bubbles = BUBBLES.map(([color, r, z, anchor], i) => {
      const m = new THREE.Mesh(sphereGeo, new THREE.MeshPhysicalMaterial({ color, roughness: 0.18, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.12 }));
      m.scale.setScalar(r);
      m.userData = { z, anchor, phase: i * 1.37, at: [0, 0] };
      world.add(m);
      return m;
    });

    const tiles = TILES.map(([letter, s, z, anchor], i) => {
      const m = makeTile(letter);
      m.scale.setScalar(s);
      m.userData = { z, anchor, phase: i * 2.1, at: [0, 0] };
      world.add(m);
      return m;
    });

    // fixed pieces, anchored the same way
    const PIECES = [
      [pencil, 0.6, (L) => [L.O.right + 34, L.O.top + L.O.height * 0.45]],
      // stopwatch: below-left of the sheet when the text column leaves room there, else below-right
      [watch, -0.8, (L) => (L.O.left - L.S.left > 260 ? [L.O.left - 46, L.O.bottom - 30] : [L.O.right + 78, L.O.bottom - 18])],
      [cap, -0.6, (L) => [L.C.right - 6, L.C.top - 16]],
      [books, -0.4, (L) => [L.C.right + 18, L.C.bottom - 6]],
    ].map(([obj, z, anchor]) => { obj.userData.z = z; obj.userData.anchor = anchor; obj.userData.at = [0, 0]; return obj; });

    let halfW = 5;
    let halfH = 3.15;
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    // page pixel -> world point at depth z (perspective: farther planes see more)
    const toWorld = ([px, py], z, w, h) => {
      const hh = tanHalf * (camera.position.z - z);
      return [((px / w) * 2 - 1) * hh * camera.aspect, -((py / h) * 2 - 1) * hh];
    };
    const rectOf = (sel, box) => {
      const r = document.querySelector(sel)?.getBoundingClientRect();
      if (!r) return null;
      const left = r.left - box.left;
      const top = r.top - box.top;
      return { left, top, right: left + r.width, bottom: top + r.height, width: r.width, height: r.height };
    };
    const measure = () => {
      const box = host.getBoundingClientRect();
      const w = box.width || 1;
      const h = box.height || 1;
      const fallback = { left: w * 0.6, top: h * 0.15, right: w * 0.9, bottom: h * 0.85, width: w * 0.3, height: h * 0.7 };
      const S = rectOf('.lp-story-body', box) || { left: w * 0.05, top: h * 0.15, right: w * 0.4, bottom: h * 0.85, width: w * 0.35, height: h * 0.7 };
      const O = rectOf('.omr', box) || S;
      let C = rectOf('.lp-card', box) || fallback;
      // the app-soon strip sits above the card: objects hang off the top of the whole stack
      const strip = rectOf('.lp-auth > .lp-app', box);
      if (strip && strip.top < C.top) C = { ...C, top: strip.top, height: C.bottom - strip.top };
      const L = { W: w, H: h, S, O, C, gx: (S.right + C.left) / 2 };
      // keep every object on screen, however tall the card is
      const clamp = ([x, y]) => [Math.min(Math.max(x, 40), w - 40), Math.min(Math.max(y, 48), h - 48)];
      for (const o of [...PIECES, ...bubbles, ...tiles]) o.userData.at = toWorld(clamp(o.userData.anchor(L)), o.userData.z, w, h);
    };
    const place = () => {
      const w = host.clientWidth || 1;
      const h = host.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      halfH = tanHalf * camera.position.z;
      halfW = halfH * camera.aspect;
      measure();
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(host);
    // the card slides in and the OMR settles: measure again once they have landed
    const remeasure = [700, 1600].map((ms) => setTimeout(measure, ms));

    const pointer = { x: 0, y: 0 };
    const onMove = (e) => {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    const planeAt = (t) => {
      const a = t * 0.22;
      return new THREE.Vector3(halfW * 1.05 * Math.sin(a), halfH * (0.86 + 0.06 * Math.sin(2 * a)), -3.2 + Math.cos(a) * 0.6);
    };

    const clock = new THREE.Clock();
    let raf = 0;
    const frame = () => {
      const t = clock.getElapsedTime();
      world.rotation.y += (pointer.x * 0.12 - world.rotation.y) * 0.05;
      world.rotation.x += (pointer.y * 0.07 - world.rotation.x) * 0.05;

      const put = (o, bob, speed, phase = 0) => {
        const [x, y] = o.userData.at;
        o.position.set(x, y + Math.sin(t * speed + phase) * bob, o.userData.z);
      };
      put(pencil, 0.12, 1.1);
      pencil.rotation.set(0.15, t * 0.35, -0.62 + Math.sin(t * 2.2) * 0.04);

      put(watch, 0.1, 0.9, 1);
      watch.rotation.set(0.12 + Math.sin(t * 0.6) * 0.08, -0.35 + Math.sin(t * 0.5) * 0.18, 0.08);
      watch.userData.second.rotation.z = -t * ((Math.PI * 2) / 8); // one lap every 8 s
      watch.userData.minute.rotation.z = -t * ((Math.PI * 2) / 96);

      put(cap, 0.1, 0.8, 2);
      cap.rotation.set(0.5 + Math.sin(t * 0.7) * 0.08, t * 0.25, 0.12);

      put(books, 0.06, 0.7, 3);
      books.rotation.set(0.42, -0.5 + Math.sin(t * 0.4) * 0.12, 0.06);

      for (const b of bubbles) {
        const { at: [x, y], z, phase } = b.userData;
        b.position.set(x + Math.cos(t * 0.5 + phase) * 0.08, y + Math.sin(t * 0.9 + phase) * 0.14, z);
      }
      for (const tile of tiles) {
        const { at: [x, y], z, phase } = tile.userData;
        tile.position.set(x, y + Math.sin(t * 0.8 + phase) * 0.12, z);
        tile.rotation.set(Math.sin(t * 0.5 + phase) * 0.45, Math.sin(t * 0.4 + phase) * 0.7, Math.sin(t * 0.3 + phase) * 0.2);
      }

      plane.position.copy(planeAt(t));
      plane.lookAt(world.localToWorld(planeAt(t + 0.05)));
      plane.rotateZ(Math.sin(t * 0.44) * 0.5); // bank into the turns

      dust.rotation.y = t * 0.012;
      dust.position.y = Math.sin(t * 0.2) * 0.15;

      renderer.render(scene, camera);
      raf = reduce ? 0 : requestAnimationFrame(frame);
    };
    frame();

    const onVisibility = () => {
      if (reduce) return;
      if (document.hidden) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else if (!raf) {
        raf = requestAnimationFrame(frame);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelAnimationFrame(raf);
      remeasure.forEach(clearTimeout);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointermove', onMove);
      ro.disconnect();
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        mats.forEach((m) => { m.map?.dispose(); m.dispose(); });
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={hostRef} className="lp-scene" aria-hidden="true" />;
}
