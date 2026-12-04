/* =========================================================
   Garrafa turbinada 3D (Three.js)
   Garrafa PET com 7 camadas de verdade; ao rolar, a tampa e a garrafa
   sobem e as camadas se separam, acendendo a lista ao lado.
   Mesma base do hambúrguer 3D do Gordinho Burguer.
   ========================================================= */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const section = document.querySelector('.turbo');
const canvas = document.getElementById('turbo-canvas');
const listEl = document.querySelector('[data-layers]');
const listItems = listEl ? [...listEl.querySelectorAll('li')] : [];
const desktop = window.matchMedia('(min-width: 961px)');

/* ---------- Qualidade conforme o aparelho (?qualidade=alta|leve|sem3d) ---------- */
function detectTier() {
  const forced = new URLSearchParams(location.search).get('qualidade');
  if (forced in { alta: 1, leve: 1, sem3d: 1 }) return { alta: 'high', leve: 'low', sem3d: 'off' }[forced];
  let gpu = '';
  try {
    const gl = document.createElement('canvas').getContext('webgl');
    if (!gl) return 'off';
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    gpu = String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  } catch { return 'off'; }
  if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(gpu)) return 'off';
  const cores = navigator.hardwareConcurrency || 8;
  const mem = navigator.deviceMemory || 8;
  if (cores <= 4 || mem <= 4 || /intel.*(hd|uhd)|mali-[gt]?[1-7]\d|adreno.*\b[3-5]\d\d\b|powervr/i.test(gpu)) return 'low';
  return 'high';
}

function main() {
  if (!section || !canvas) return;
  let tier = detectTier();
  if (tier === 'off') return;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: tier === 'high', alpha: true, powerPreference: 'high-performance' });
  } catch { return; }

  document.documentElement.classList.add('has-turbo3d');
  renderer.setPixelRatio(tier === 'high' ? Math.min(window.devicePixelRatio, 2) : 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = tier === 'high';
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.6;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);

  /* ---------- Luzes: estúdio com contraluz roxa e amarela ---------- */
  scene.add(new THREE.HemisphereLight(0xeee2ff, 0x1e0836, 0.75));
  const key = new THREE.DirectionalLight(0xfff3e2, 2.5);
  key.position.set(4, 7, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 1; key.shadow.camera.far = 30;
  key.shadow.camera.left = key.shadow.camera.bottom = -5;
  key.shadow.camera.right = key.shadow.camera.top = 5;
  key.shadow.bias = -0.0008; key.shadow.normalBias = 0.02;
  scene.add(key);
  const rimPurple = new THREE.DirectionalLight(0xa06cf0, 4.2);
  rimPurple.position.set(-5, 3, -4);
  scene.add(rimPurple);
  const rimYellow = new THREE.DirectionalLight(0xffc31f, 1.8);
  rimYellow.position.set(5, 1.5, -3);
  scene.add(rimYellow);

  /* ---------- Utilidades ---------- */
  const rand = (a, b) => a + Math.random() * (b - a);
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  /* textura granulada: base + pontinhos de várias cores */
  const grainTex = (base, specks, count, rMax) => canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < count; i++) {
      g.fillStyle = specks[(Math.random() * specks.length) | 0];
      g.globalAlpha = rand(0.35, 1);
      g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, rand(0.6, rMax), rand(0.5, rMax * 0.8), Math.random() * 3, 0, 7); g.fill();
    }
    g.globalAlpha = 1;
  });
  /* textura de redemoinho cremoso (açaí, mousse, leite condensado) */
  const swirlTex = (base, light, dark) => canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      g.strokeStyle = Math.random() < 0.5 ? light : dark;
      g.globalAlpha = rand(0.08, 0.3);
      g.lineWidth = rand(3, 14);
      g.beginPath();
      const y = Math.random() * h;
      for (let x = -20; x <= w + 20; x += 16) g.lineTo(x, y + Math.sin(x * 0.03 + i) * rand(6, 18));
      g.stroke();
    }
    g.globalAlpha = 1;
  });

  /* ---------- Estrutura ---------- */
  const wrapper = new THREE.Group(); /* posição e inclinação */
  const spinner = new THREE.Group(); /* gira */
  wrapper.add(spinner);
  scene.add(wrapper);

  const R = 0.6;          /* raio do recheio */
  const BASE_Y = 0.07;    /* fundo da garrafa */

  /* camada = cilindro com topo ondulado; base em y = 0 */
  function layerGeo(h, wobble) {
    const geo = new THREE.CylinderGeometry(R, R, h, 96, 8);
    geo.translate(0, h / 2, 0);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const a = Math.atan2(z, x);
      if (y > h - 0.001) p.setY(i, y + Math.sin(a * 3 + x * 4) * wobble + Math.cos(z * 6) * wobble * 0.6);
      else if (y < 0.001) p.setY(i, y + Math.sin(a * 2 + 1) * wobble * 0.5);
    }
    geo.computeVertexNormals();
    return geo;
  }

  /* de baixo para cima; `list` é a posição na lista ao lado */
  const DEF = [
    { list: 6, h: 0.30, wob: 0.025, mat: () => new THREE.MeshPhysicalMaterial({ map: swirlTex('#ff86a8', '#ffd1de', '#e8507a'), roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.25 }) },
    { list: 5, h: 0.24, wob: 0.035, mat: () => new THREE.MeshStandardMaterial({ map: grainTex('#d9a56b', ['#b8814a', '#f0c98f', '#8a5a2e'], 5000, 3), roughness: 0.9 }),
      chunks: { n: 22, color: '#dcae76', geo: () => new THREE.BoxGeometry(0.13, 0.08, 0.13) } },
    { list: 4, h: 0.24, wob: 0.04, mat: () => new THREE.MeshStandardMaterial({ map: grainTex('#a8662e', ['#6e3d16', '#d49a5a', '#f3c98a'], 6000, 4), roughness: 0.85 }),
      chunks: { n: 40, color: '#b8783c', geo: () => new THREE.DodecahedronGeometry(0.055, 0) } },
    { list: 3, h: 0.22, wob: 0.02, mat: () => new THREE.MeshStandardMaterial({ map: grainTex('#e4b47a', ['#c99055', '#f5d6a6', '#a06a36'], 9000, 1.6), roughness: 0.95 }) },
    { list: 2, h: 0.22, wob: 0.03, mat: () => new THREE.MeshPhysicalMaterial({ map: swirlTex('#fff0c2', '#ffffff', '#f1d98f'), roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.1 }) },
    { list: 1, h: 0.22, wob: 0.02, mat: () => new THREE.MeshStandardMaterial({ map: grainTex('#fbf7ee', ['#ece3d2', '#ffffff', '#ddd2bd'], 7000, 1.4), roughness: 1 }) },
    { list: 0, h: 0.52, wob: 0.045, mat: () => new THREE.MeshPhysicalMaterial({ map: swirlTex('#4a1670', '#7b3fc4', '#250838'), roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.2, sheen: 0.4, sheenColor: new THREE.Color('#b58bea') }) },
  ];

  const layers = [];
  let stackY = BASE_Y;
  DEF.forEach((d, i) => {
    const holder = new THREE.Group();
    const mesh = new THREE.Mesh(layerGeo(d.h, d.wob), d.mat());
    mesh.castShadow = mesh.receiveShadow = true;
    holder.add(mesh);
    if (d.chunks) {
      const c = d.chunks;
      const inst = new THREE.InstancedMesh(c.geo(), new THREE.MeshStandardMaterial({ color: c.color, roughness: 0.8 }), c.n);
      const dummy = new THREE.Object3D();
      for (let k = 0; k < c.n; k++) {
        const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * R * 0.88;
        dummy.position.set(Math.cos(a) * r, d.h + 0.01, Math.sin(a) * r);
        dummy.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
        dummy.scale.setScalar(rand(0.7, 1.25));
        dummy.updateMatrix();
        inst.setMatrixAt(k, dummy.matrix);
      }
      inst.castShadow = true;
      holder.add(inst);
    }
    spinner.add(holder);
    layers.push({ holder, base: stackY, list: d.list, drop: reduced ? 1 : 0, idx: i });
    stackY += d.h;
  });
  const FILL_TOP = stackY; /* ~2.03 */

  /* ---------- Garrafa PET ---------- */
  const shellHolder = new THREE.Group();
  spinner.add(shellHolder);
  {
    const pts = [];
    const add = (x, y) => pts.push(new THREE.Vector2(x, y));
    add(0, 0); add(0.45, 0); add(0.6, 0.015); add(0.655, 0.06); add(0.67, 0.14);
    /* corpo com anéis (como a garrafa da Millenium) */
    for (let y = 0.2; y <= 2.15; y += 0.05) {
      const ring = [0.72, 1.02, 1.32, 1.62].some(r => Math.abs(y - r) < 0.04) ? 0.645 : 0.67;
      add(ring, y);
    }
    add(0.66, 2.24); add(0.62, 2.34); add(0.54, 2.44); add(0.44, 2.52); add(0.36, 2.58);
    add(0.335, 2.62); add(0.335, 2.74); add(0.37, 2.76); add(0.37, 2.79); add(0.335, 2.8);
    const geo = new THREE.LatheGeometry(pts, 96);
    geo.computeVertexNormals();
    const mat = tier === 'high'
      ? new THREE.MeshPhysicalMaterial({ color: '#ffffff', transmission: 1, thickness: 0.12, ior: 1.42, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.05, transparent: true, opacity: 1, specularIntensity: 1 })
      : new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.16, roughness: 0.08, metalness: 0, depthWrite: false });
    const shell = new THREE.Mesh(geo, mat);
    shell.renderOrder = 2;
    shellHolder.add(shell);
    shellHolder.userData.mat = mat;
  }

  /* ---------- Selo Millenium na frente ---------- */
  const STICK_ARC = 1.1, STICK_H = 0.66, STICK_R = 0.68;
  const stickerTex = canvasTex(600, Math.round(600 * STICK_H / (STICK_R * STICK_ARC)), () => {});
  stickerTex.wrapS = stickerTex.wrapT = THREE.ClampToEdgeWrapping;
  {
    const img = new Image();
    img.onload = () => {
      const c = stickerTex.image, g = c.getContext('2d');
      g.clearRect(0, 0, c.width, c.height);
      const s = c.height;
      g.drawImage(img, (c.width - s) / 2, 0, s, s);
      stickerTex.needsUpdate = true;
    };
    img.src = 'img/logo.svg';
  }
  const sticker = new THREE.Mesh(
    new THREE.CylinderGeometry(STICK_R, STICK_R, STICK_H, 48, 1, true, -STICK_ARC / 2, STICK_ARC),
    new THREE.MeshStandardMaterial({ map: stickerTex, transparent: true, alphaTest: 0.05, roughness: 0.4, side: THREE.FrontSide })
  );
  sticker.position.y = 1.15;
  sticker.renderOrder = 3;
  shellHolder.add(sticker);

  /* ---------- Tampa amarela com ranhuras ---------- */
  const capHolder = new THREE.Group();
  spinner.add(capHolder);
  {
    const ridges = canvasTex(512, 64, (g, w, h) => {
      g.fillStyle = '#ffc31f'; g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 8) { g.fillStyle = 'rgba(160,100,0,.35)'; g.fillRect(x, 0, 3, h); }
    });
    const side = new THREE.MeshPhysicalMaterial({ map: ridges, bumpMap: ridges, bumpScale: 2, roughness: 0.4, clearcoat: 0.6 });
    const top = new THREE.MeshPhysicalMaterial({ color: '#ffc31f', roughness: 0.35, clearcoat: 0.7 });
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.36, 64), [side, top, top]);
    cap.position.y = 2.79 + 0.18;
    cap.castShadow = true;
    capHolder.add(cap);
  }

  /* sombra de contato */
  const shadowTex = canvasTex(256, 256, (g, w) => {
    const grd = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    grd.addColorStop(0, 'rgba(10,0,25,.85)'); grd.addColorStop(0.5, 'rgba(10,0,25,.35)'); grd.addColorStop(1, 'rgba(10,0,25,0)');
    g.fillStyle = grd; g.fillRect(0, 0, w, w);
  });
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.85 }));
  contact.rotation.x = -Math.PI / 2;
  contact.position.y = -0.005;
  wrapper.add(contact);

  /* ---------- Açaí e granola flutuando em volta ---------- */
  const floaters = [];
  {
    const berryMat = new THREE.MeshPhysicalMaterial({ color: '#3a1160', roughness: 0.25, clearcoat: 1 });
    const granMat = new THREE.MeshStandardMaterial({ color: '#c98a45', roughness: 0.85 });
    const berryGeo = new THREE.SphereGeometry(0.11, 24, 16);
    const granGeo = new THREE.DodecahedronGeometry(0.08, 0);
    const n = tier === 'high' ? 26 : 12;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(i % 2 ? granGeo : berryGeo, i % 2 ? granMat : berryMat);
      const a = (i / n) * Math.PI * 2, r = rand(1.5, 2.6);
      m.userData = { a, r, y: rand(-0.2, 3.4), sp: rand(0.12, 0.3) * (i % 3 ? 1 : -1), bob: Math.random() * 6 };
      m.scale.setScalar(rand(0.7, 1.4));
      wrapper.add(m);
      floaters.push(m);
    }
  }

  /* ---------- Tamanho ---------- */
  let W = 1, H = 1;
  function resize() {
    W = canvas.clientWidth || 1; H = canvas.clientHeight || 1;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  /* versão leve se o aparelho não acompanhar */
  function applyLow() {
    tier = 'low';
    renderer.setPixelRatio(1);
    renderer.shadowMap.enabled = false;
    scene.traverse(o => {
      if (!o.material) return;
      (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => {
        if (m.isMeshPhysicalMaterial) { m.transmission = 0; m.clearcoat = 0; m.sheen = 0; }
        m.needsUpdate = true;
      });
    });
    const sm = shellHolder.userData.mat;
    if (sm.isMeshPhysicalMaterial) { sm.transparent = true; sm.opacity = 0.18; sm.depthWrite = false; }
    resize();
  }
  let lastT = performance.now(), acc = 0, frames = 0, dead = false, bad = 0;
  function watchFps() {
    const now = performance.now(), dt = now - lastT;
    lastT = now;
    if (document.hidden || dt > 250) { acc = 0; frames = 0; return; }
    acc += dt; frames++;
    if (frames < 90) return;
    const fps = (1000 * frames) / acc;
    acc = 0; frames = 0;
    if (tier === 'high' && fps < 28) return applyLow();
    if (tier === 'low' && fps < 16) {
      if (++bad >= 2) { dead = true; document.documentElement.classList.remove('has-turbo3d'); }
    } else bad = 0;
  }

  /* ---------- Entrada e controle ---------- */
  const mouse = { x: 0, y: 0 };
  section.addEventListener('pointermove', e => {
    const r = section.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    mouse.y = ((e.clientY - r.top) / r.height) * 2 - 1;
  });
  section.addEventListener('pointerleave', () => { mouse.x = 0; mouse.y = 0; });

  let visible = false, started = reduced, startTime = 0;
  const clock = new THREE.Clock();
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !started) { started = true; startTime = clock.getElapsedTime(); }
  }, { threshold: 0.05 }).observe(section);

  const clamp01 = v => Math.min(1, Math.max(0, v));
  const ss = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const easeOutBack = t => { const c1 = 1.6, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };

  function progress() {
    const r = section.getBoundingClientRect();
    if (desktop.matches) return clamp01(-r.top / Math.max(1, r.height - innerHeight));
    return clamp01((innerHeight - r.top) / (innerHeight + r.height));
  }

  let pSmooth = 0;
  function frame() {
    if (dead) return;
    requestAnimationFrame(frame);
    if (!visible) return;
    watchFps();
    const t = clock.getElapsedTime();
    const p = progress();
    pSmooth += (p - pSmooth) * (reduced ? 1 : 0.08);
    const q = pSmooth;

    /* fases: monta, separa as camadas, monta de novo */
    const explode = desktop.matches
      ? ss(0.12, 0.42, q) * (1 - ss(0.8, 0.96, q))
      : ss(0.32, 0.55, q) * (1 - ss(0.82, 0.96, q));

    /* lista ao lado acende de baixo para cima conforme separa */
    if (listEl) {
      listEl.classList.toggle('is-exploding', explode > 0.08);
      listItems.forEach((li, j) => {
        const i = 6 - j; /* índice de baixo para cima */
        li.classList.toggle('is-on', explode > 0.18 + i * 0.1);
      });
    }

    /* câmera e enquadramento */
    const camDist = 10.2;
    const s0 = (() => {
      const visH = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camDist;
      const visW = visH * camera.aspect;
      /* montada: ~3.2 de altura; aberta: ~4.8 (camadas separadas) */
      return THREE.MathUtils.clamp(Math.min(visW / 2.7, visH / (4.3 + explode * 1.9)), 0.5, 1.25);
    })();
    const lookY = (1.45 + explode * 0.95) * s0;
    camera.position.set(0, lookY + 1.1 - explode * 0.4, camDist);
    camera.lookAt(0, lookY, 0);
    const s = s0;
    const bob = reduced ? 0 : Math.sin(t * 1.2) * 0.05;
    wrapper.scale.setScalar(s);
    wrapper.position.set(0, bob, 0);
    wrapper.rotation.x += ((0.12 + mouse.y * 0.12 - explode * 0.06) - wrapper.rotation.x) * 0.06;
    wrapper.rotation.z += ((-mouse.x * 0.07) - wrapper.rotation.z) * 0.06;
    spinner.rotation.y = (reduced ? 0 : t * 0.35) + q * Math.PI * 2.2 + mouse.x * 0.35;

    /* camadas caem uma a uma na primeira vez e depois se separam */
    const since = t - startTime;
    const SPREAD = 0.4;
    layers.forEach(L => {
      if (started && L.drop < 1) L.drop = clamp01((since - 0.1 - L.idx * 0.12) / 0.7);
      const dropOff = (1 - easeOutBack(L.drop)) * 5;
      L.holder.position.y = L.base + L.idx * SPREAD * explode + (started ? dropOff : 30);
      L.holder.rotation.y = explode * (L.idx % 2 ? 0.55 : -0.55);
      L.holder.rotation.x = explode * Math.sin(L.idx * 1.7) * 0.1;
      L.holder.position.x = explode * Math.sin(L.idx * 2.3) * 0.12;
    });

    /* garrafa e selo sobem e somem; tampa voa girando */
    const appear = reduced ? 1 : clamp01((since - 0.1 - DEF.length * 0.12) / 0.6);
    /* a garrafa sobe um pouco, vai para trás e some; o selo some junto */
    const shellLift = explode * 2.2;
    shellHolder.position.y = shellLift + (1 - easeOutBack(appear)) * 3;
    shellHolder.position.z = -explode * 0.8;
    const sm = shellHolder.userData.mat;
    const shellOpacity = clamp01(1 - explode * 1.25) * appear;
    shellHolder.visible = appear > 0.01 && shellOpacity > 0.01;
    if (sm.isMeshPhysicalMaterial && sm.transmission > 0) { sm.opacity = shellOpacity; }
    else sm.opacity = 0.18 * shellOpacity;
    sticker.material.opacity = shellOpacity;
    /* a tampa voa girando para o alto e para o lado */
    const capIn = reduced ? 1 : clamp01((since - 0.3 - DEF.length * 0.12) / 0.6);
    capHolder.position.y = explode * 2.1 + (1 - easeOutBack(capIn)) * 4;
    capHolder.position.x = explode * 1.15;
    capHolder.position.z = explode * 0.4;
    capHolder.rotation.y = explode * 3.2;
    capHolder.rotation.z = -explode * 0.6;
    capHolder.visible = capIn > 0.01;
    contact.material.opacity = 0.85 * (1 - explode * 0.6);

    /* açaí e granola orbitando */
    floaters.forEach(m => {
      const u = m.userData;
      const a = u.a + (reduced ? 0 : t * u.sp);
      m.position.set(Math.cos(a) * u.r * (1 + explode * 0.25), u.y + explode * 1.4 + Math.sin(t * 1.4 + u.bob) * 0.12, Math.sin(a) * u.r * (1 + explode * 0.25));
      m.rotation.x = t * 0.6 + u.bob; m.rotation.y = t * 0.4;
    });

    renderer.render(scene, camera);
  }
  renderer.compile(scene, camera);
  frame();
}

main();
