/* ==========================================================================
   Benetextil — Tecido 3D no hero (Three.js)
   Uma seda dourada ondulando atrás do hero, que reage ao mouse e à rolagem.
   Degrada com elegância: sem WebGL, sem Three.js ou com "reduzir movimento",
   o hero continua exatamente como antes (costura tracejada em CSS).
   ========================================================================== */
(() => {
  "use strict";

  const T = window.THREE;
  const hero = document.querySelector(".hero");
  const host = hero && hero.querySelector(".hero-bg");
  if (!T || !host) return;

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  let renderer;
  try {
    renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  } catch (e) {
    return; // sem WebGL: fica só o fundo 2D
  }

  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.className = "fabric-canvas";
  canvas.setAttribute("aria-hidden", "true");
  host.appendChild(canvas);

  /* ---------- Cena ---------- */
  const scene = new T.Scene();
  const FOV = 32;
  const camera = new T.PerspectiveCamera(FOV, 1, 0.1, 400);

  scene.add(new T.AmbientLight(0xf3dfae, 0.42));

  const sun = new T.DirectionalLight(0xfff3dc, 0.72);
  sun.position.set(-4, 6, 9);
  scene.add(sun);

  const glow = new T.PointLight(0xe8b94a, 0.8, 80);
  glow.position.set(4, 1, 5);
  scene.add(glow);

  /* ---------- Tecido ---------- */
  const W = 40;
  const H = 3.4;
  const mobile = innerWidth < 700;
  const SX = mobile ? 90 : 180;
  const SY = mobile ? 18 : 36;

  const geo = new T.PlaneGeometry(W, H, SX, SY);
  const pos = geo.attributes.position;
  const base = Float32Array.from(pos.array); // posições originais (x, y)

  // degradê dourado ao longo do tecido (vertex colors)
  const cA = new T.Color("#6f5413");
  const cB = new T.Color("#d4ac35");
  const cC = new T.Color("#8c6d1a");
  const colors = new Float32Array(pos.count * 3);
  const tmp = new T.Color();
  for (let i = 0; i < pos.count; i++) {
    const u = base[i * 3] / W + 0.5; // 0..1 em x
    const v = base[i * 3 + 1] / H + 0.5; // 0..1 em y
    const k = clamp(u * 0.75 + v * 0.35, 0, 1);
    if (k < 0.5) tmp.copy(cA).lerp(cB, k * 2);
    else tmp.copy(cB).lerp(cC, (k - 0.5) * 2);
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute("color", new T.BufferAttribute(colors, 3));

  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.32,
    roughness: 0.42,
    side: T.DoubleSide,
  });
  const cloth = new T.Mesh(geo, mat);
  const TILT = -1.15;
  cloth.rotation.set(TILT, 0, -0.04);
  scene.add(cloth);

  /* ---------- Tamanho / enquadramento ---------- */
  let visH = 7;
  let clothScale = 1;
  const resize = () => {
    const w = hero.clientWidth;
    const h = hero.clientHeight;
    if (!w || !h) return;
    const aspect = w / h;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(w, h, false);
    camera.aspect = aspect;

    // largura visível constante (~14 unidades) em qualquer tela
    const dist = 14 / aspect / (2 * Math.tan((FOV * Math.PI) / 360));
    camera.position.set(0, 0, dist);
    visH = 14 / aspect;
    camera.updateProjectionMatrix();

    // faixa de seda ancorada na base do hero: ~170px de altura projetada
    const unitsPerPx = visH / h;
    clothScale = (140 * unitsPerPx) / (H * Math.sin(-TILT));
    cloth.scale.setScalar(clothScale);
    cloth.position.set(0, -visH / 2 + 78 * unitsPerPx, 0);
  };

  /* ---------- Interação ---------- */
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  let scrollY = 0;

  hero.addEventListener("pointermove", (e) => {
    const r = hero.getBoundingClientRect();
    mouse.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
    mouse.ty = -(((e.clientY - r.top) / r.height) * 2 - 1);
  });
  hero.addEventListener("pointerleave", () => {
    mouse.tx = 0;
    mouse.ty = 0;
  });
  addEventListener(
    "scroll",
    () => {
      scrollY = window.scrollY;
    },
    { passive: true }
  );

  /* ---------- Animação ---------- */
  const count = pos.count;
  let t = reduce ? 1.4 : 0;
  let last = performance.now();
  let running = false;
  let shown = false;

  const frame = (now) => {
    if (!running) return;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    t += dt;
    draw(t);
    requestAnimationFrame(frame);
  };

  function draw(time) {
    mouse.x += (mouse.tx - mouse.x) * 0.06;
    mouse.y += (mouse.ty - mouse.y) * 0.06;

    // posição do mouse no plano local do tecido
    const mx = (mouse.x * 7) / clothScale;
    const my = 0;
    const force = Math.hypot(mouse.tx - mouse.x, mouse.ty - mouse.y) * 1.8 + 0.35;

    const a = pos.array;
    for (let i = 0; i < count; i++) {
      const x = base[i * 3];
      const y = base[i * 3 + 1];

      let z =
        1.05 * Math.sin(x * 0.42 + time * 0.85) +
        0.55 * Math.sin(x * 0.95 - time * 1.2 + y * 1.3) +
        0.3 * Math.sin(y * 2.1 + time * 1.05 + x * 0.3);

      const dx = x - mx;
      const dy = y - my;
      z += 1.6 * force * Math.exp(-(dx * dx + dy * dy) / 14);

      a[i * 3 + 2] = z;
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();

    cloth.rotation.x = TILT + mouse.y * 0.05 + clamp(scrollY / 3000, 0, 0.25);
    cloth.rotation.y = mouse.x * 0.05;
    glow.position.x = 4 + mouse.x * 5;
    glow.position.y = 1 + mouse.y * 3;

    renderer.render(scene, camera);

    if (!shown) {
      shown = true;
      requestAnimationFrame(() => {
        canvas.classList.add("on");
        hero.classList.add("has-fabric");
      });
    }
  }

  const start = () => {
    if (running || reduce) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  };
  const stop = () => {
    running = false;
  };

  resize();
  draw(t); // primeiro quadro (também é o único com "reduzir movimento")

  new ResizeObserver(() => {
    resize();
    if (!running) draw(t);
  }).observe(hero);

  new IntersectionObserver(
    (es) => (es[0].isIntersecting && !document.hidden ? start() : stop()),
    { threshold: 0 }
  ).observe(hero);

  document.addEventListener("visibilitychange", () => (document.hidden ? stop() : start()));
})();
