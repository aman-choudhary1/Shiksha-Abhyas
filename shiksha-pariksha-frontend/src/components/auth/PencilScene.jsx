import { useEffect, useRef } from 'react';
import * as THREE from 'three';

/*
 * A 3D exam pencil and glossy answer bubbles (A/B/C/D colours) floating on the
 * left login panel. Loaded lazily, desktop only. Follows the pointer gently,
 * stops when the tab is hidden and renders one still frame for reduced motion.
 */

const BUBBLES = [
  // colour, radius, x (share of half width), y, z
  ['#6366F1', 0.26, 0.86, 2.35, -0.4],
  ['#0EA5E9', 0.16, 0.42, 2.95, -1.4],
  ['#F59E0B', 0.22, 0.9, -2.45, 0],
  ['#EC4899', 0.16, 0.62, -3.05, -1],
  ['#0EA5E9', 0.12, 0.98, 0.95, -1.8],
];

function makePencil() {
  const g = new THREE.Group();
  const hex = 6;
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.3, 3.6, hex),
    new THREE.MeshStandardMaterial({ color: '#F6B92B', roughness: 0.42, metalness: 0.05, flatShading: true }),
  );
  g.add(body);

  // little stripe printed on the body
  const stripe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.305, 0.305, 0.08, hex),
    new THREE.MeshStandardMaterial({ color: '#2E2A72', roughness: 0.5, flatShading: true }),
  );
  stripe.position.y = 1.05;
  g.add(stripe);

  const wood = new THREE.Mesh(
    new THREE.ConeGeometry(0.3, 0.75, hex),
    new THREE.MeshStandardMaterial({ color: '#EBC9A0', roughness: 0.8, flatShading: true }),
  );
  wood.rotation.x = Math.PI;
  wood.position.y = -1.8 - 0.375;
  g.add(wood);

  const lead = new THREE.Mesh(
    new THREE.ConeGeometry(0.095, 0.24, 12),
    new THREE.MeshStandardMaterial({ color: '#26243A', roughness: 0.35, metalness: 0.4 }),
  );
  lead.rotation.x = Math.PI;
  // the lead replaces the last third of the wood cone (tip at y = -2.55)
  lead.position.y = -2.55 + 0.12;
  g.add(lead);

  const ferrule = new THREE.Mesh(
    new THREE.CylinderGeometry(0.315, 0.315, 0.38, 24),
    new THREE.MeshStandardMaterial({ color: '#CDD1DC', roughness: 0.28, metalness: 0.85 }),
  );
  ferrule.position.y = 1.8 + 0.19;
  g.add(ferrule);

  for (const y of [1.88, 2.1]) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.318, 0.018, 8, 32),
      new THREE.MeshStandardMaterial({ color: '#A9AEBD', roughness: 0.3, metalness: 0.9 }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    g.add(ring);
  }

  const eraser = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.3, 0.42, 24),
    new THREE.MeshStandardMaterial({ color: '#F48FB1', roughness: 0.9 }),
  );
  eraser.position.y = 1.8 + 0.38 + 0.21;
  g.add(eraser);

  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.3, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    eraser.material,
  );
  cap.scale.y = 0.35;
  cap.position.y = 1.8 + 0.38 + 0.42;
  g.add(cap);

  return g;
}

export default function PencilScene() {
  const hostRef = useRef(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch {
      return undefined; // no WebGL: the panel simply shows without the scene
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
    camera.position.set(0, 0, 10);

    scene.add(new THREE.HemisphereLight('#E0E4FF', '#1B1846', 1.1));
    const key = new THREE.DirectionalLight('#FFFFFF', 2.2);
    key.position.set(-4, 5, 6);
    scene.add(key);
    const rim = new THREE.DirectionalLight('#A5B4FC', 2.4);
    rim.position.set(5, -2, -4);
    scene.add(rim);

    const world = new THREE.Group();
    scene.add(world);

    const pencil = makePencil();
    pencil.scale.setScalar(0.56);
    world.add(pencil);

    const sphereGeo = new THREE.SphereGeometry(1, 48, 32);
    const bubbles = BUBBLES.map(([color, r, fx, y, z], i) => {
      const mesh = new THREE.Mesh(
        sphereGeo,
        new THREE.MeshPhysicalMaterial({ color, roughness: 0.18, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.12 }),
      );
      mesh.scale.setScalar(r);
      mesh.userData = { fx, y, z, phase: i * 1.37 };
      world.add(mesh);
      return mesh;
    });

    let halfW = 2.3;
    const place = () => {
      const w = host.clientWidth || 1;
      const h = host.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
      halfW = halfH * camera.aspect;
      pencil.position.set(halfW * 0.7, 0.35, 0.6);
    };
    place();
    const ro = new ResizeObserver(place);
    ro.observe(host);

    const pointer = { x: 0, y: 0 };
    const onMove = (e) => {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', onMove, { passive: true });

    const clock = new THREE.Clock();
    let raf = 0;
    const frame = () => {
      const t = clock.getElapsedTime();
      world.rotation.y += (pointer.x * 0.18 - world.rotation.y) * 0.05;
      world.rotation.x += (pointer.y * 0.1 - world.rotation.x) * 0.05;

      pencil.rotation.z = -0.36 + Math.sin(t * 0.8) * 0.05;
      pencil.rotation.y = t * 0.35;
      pencil.position.y = 0.35 + Math.sin(t * 1.1) * 0.12;

      for (const b of bubbles) {
        const { fx, y, z, phase } = b.userData;
        b.position.set(halfW * fx + Math.cos(t * 0.5 + phase) * 0.08, y + Math.sin(t * 0.9 + phase) * 0.14, z);
      }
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
        clock.getDelta();
        raf = requestAnimationFrame(frame);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointermove', onMove);
      ro.disconnect();
      scene.traverse((o) => {
        if (o.isMesh) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={hostRef} className="lp-scene" aria-hidden="true" />;
}
