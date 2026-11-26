/* ==========================================================================
   Benetextil — animações e carrosséis (JS puro, sem dependências)
   Depende de script.js (PRODUTOS, CATEGORIAS, abrirProdutoModal,
   montarLinkWhatsapp). Carregar DEPOIS dele.
   ========================================================================== */
(() => {
  "use strict";

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const mod = (n, m) => ((n % m) + m) % m;

  const ICON_PREV =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg>';
  const ICON_NEXT =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg>';

  const nomeCategoria = (id) => CATEGORIAS.find((c) => c.id === id)?.nome || id;

  /* ------------------------------------------------------------------------
     Utilitários de carrossel: autoplay (pausa em hover/fora da tela) e swipe
     ------------------------------------------------------------------------ */
  function makeAutoplay(root, step, ms) {
    let id = null;
    let hovered = false;
    let visible = false;

    const tick = () => {
      if (hovered || !visible || document.hidden || reduce) return;
      step();
    };
    const restart = () => {
      if (id) clearInterval(id);
      id = setInterval(tick, ms);
    };

    new IntersectionObserver(
      (es) => {
        visible = es[0].isIntersecting;
      },
      { threshold: 0.25 }
    ).observe(root);

    root.addEventListener("pointerenter", () => (hovered = true));
    root.addEventListener("pointerleave", () => (hovered = false));
    root.addEventListener("focusin", () => (hovered = true));
    root.addEventListener("focusout", () => (hovered = false));

    restart();
    return { restart };
  }

  function addSwipe(el, onPrev, onNext) {
    let sx = 0;
    let sy = 0;
    let active = false;
    let moved = false;

    el.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      active = true;
      moved = false;
      sx = e.clientX;
      sy = e.clientY;
    });
    el.addEventListener("pointerup", (e) => {
      if (!active) return;
      active = false;
      const dx = e.clientX - sx;
      const dy = e.clientY - sy;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        moved = true;
        dx < 0 ? onNext() : onPrev();
      }
    });
    el.addEventListener("pointercancel", () => (active = false));
    // se foi arrasto, não deixa virar clique (abrir modal)
    el.addEventListener(
      "click",
      (e) => {
        if (moved) {
          e.stopPropagation();
          e.preventDefault();
          moved = false;
        }
      },
      true
    );
  }

  /* ------------------------------------------------------------------------
     Entrada do hero (depois da cortina de intro)
     ------------------------------------------------------------------------ */
  function initHeroReady() {
    const root = document.documentElement;
    const delay = root.classList.contains("no-intro") ? 60 : 1150;
    setTimeout(() => {
      root.classList.add("hero-ready");
      $$('[data-split="hero"]').forEach((el) => el.classList.add("split-in"));
    }, delay);
  }

  /* ------------------------------------------------------------------------
     Títulos palavra por palavra (SplitText / BlurText)
     ------------------------------------------------------------------------ */
  function splitWords(el) {
    el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
    let n = 0;

    const walk = (node) => {
      [...node.childNodes].forEach((ch) => {
        if (ch.nodeType === 3) {
          const frag = document.createDocumentFragment();
          ch.textContent.split(/(\s+)/).forEach((tok) => {
            if (!tok) return;
            if (/^\s+$/.test(tok)) {
              frag.appendChild(document.createTextNode(" "));
            } else {
              const s = document.createElement("span");
              s.className = "w";
              s.setAttribute("aria-hidden", "true");
              s.style.setProperty("--wi", n++);
              s.textContent = tok;
              frag.appendChild(s);
            }
          });
          ch.replaceWith(frag);
        } else if (ch.nodeType === 1) {
          walk(ch);
        }
      });
    };
    walk(el);
  }

  function initSplit() {
    if (reduce) return;
    const targets = $$('h1[data-split], h2.section-title, .destaque h2');
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("split-in");
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.35 }
    );

    targets.forEach((el) => {
      splitWords(el);
      if (el.dataset.split === "hero") {
        el.style.setProperty("--base", "300ms");
      } else {
        io.observe(el);
      }
    });
  }

  /* ------------------------------------------------------------------------
     Scroll: barra de progresso, header, parallax do hero, velocidade do marquee
     ------------------------------------------------------------------------ */
  const scrollState = { vel: 0 };

  function initScroll() {
    const header = $(".header");
    const bar = $("#scrollProgress");
    const hero = $(".hero");
    let lastY = window.scrollY;
    let ticking = false;

    const update = () => {
      ticking = false;
      const y = window.scrollY;
      const max = document.documentElement.scrollHeight - innerHeight;
      if (bar) bar.style.setProperty("--p", max > 0 ? (y / max).toFixed(4) : 0);
      header?.classList.toggle("scrolled", y > 20);
      if (hero && y < innerHeight * 1.5) hero.style.setProperty("--sy", y);
      scrollState.vel = y - lastY;
      lastY = y;
    };

    addEventListener(
      "scroll",
      () => {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(update);
        }
      },
      { passive: true }
    );
    update();
  }

  /* ------------------------------------------------------------------------
     Link ativo no menu conforme a seção visível
     ------------------------------------------------------------------------ */
  function initScrollSpy() {
    const links = $$(".nav-links a");
    const map = new Map(links.map((a) => [a.getAttribute("href").slice(1), a]));
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          const alvo = map.get(e.target.id) || null;
          links.forEach((a) => a.classList.toggle("active", a === alvo));
        });
      },
      { rootMargin: "-45% 0px -50% 0px" }
    );
    ["topo", "sobre", "destaques", "catalogo", "faq", "contato"].forEach((id) => {
      const s = document.getElementById(id);
      if (s) io.observe(s);
    });
  }

  /* ------------------------------------------------------------------------
     Faixa em movimento (ScrollVelocity): acelera e inverte conforme a rolagem
     ------------------------------------------------------------------------ */
  function initMarquee() {
    const track = $(".marquee-track");
    if (!track) return;

    const group = $(".marquee-group", track);
    track.appendChild(group.cloneNode(true)).setAttribute("aria-hidden", "true");
    if (reduce) return;

    const anim = track.animate(
      [{ transform: "translateX(0)" }, { transform: "translateX(-50%)" }],
      { duration: 38000, iterations: Infinity, easing: "linear" }
    );

    let rate = 1;
    const loop = () => {
      const v = scrollState.vel;
      const dir = v < 0 ? -1 : 1;
      const target = dir * (1 + clamp(Math.abs(v) * 0.28, 0, 9));
      rate += (target - rate) * 0.08;
      if (Math.abs(rate - anim.playbackRate) > 0.01) anim.playbackRate = rate;
      scrollState.vel *= 0.88;
      if (Math.abs(scrollState.vel) < 0.3) scrollState.vel = 0;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  /* ------------------------------------------------------------------------
     Contadores (CountUp)
     ------------------------------------------------------------------------ */
  function initCounters() {
    const els = $$("[data-count]");
    if (!els.length || reduce) return;

    const run = (el) => {
      const to = Number(el.dataset.count);
      const dur = 1900;
      const t0 = performance.now();
      const tick = (t) => {
        const k = clamp((t - t0) / dur, 0, 1);
        const eased = k === 1 ? 1 : 1 - Math.pow(2, -10 * k);
        el.textContent = Math.round(to * eased);
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          io.unobserve(e.target);
          run(e.target);
        });
      },
      { threshold: 0.6 }
    );
    els.forEach((el) => {
      el.textContent = "0";
      io.observe(el);
    });
  }

  /* ------------------------------------------------------------------------
     Carrossel com fade (blocos "Em destaque"): fotos da própria categoria
     ------------------------------------------------------------------------ */
  function initFadeCarousels() {
    $$(".destaque").forEach((bloco) => {
      const btn = $(".filtro-scroll", bloco);
      const inner = $(".media-inner", bloco);
      const img0 = inner && $("img", inner);
      if (!btn || !img0) return;

      const extras = (bloco.dataset.extra || "").split(",").filter(Boolean);
      let lista = PRODUTOS.filter((p) => p.categoria === btn.dataset.categoria);
      extras.forEach((id) => {
        const p = PRODUTOS.find((x) => x.id === id);
        if (p && !lista.includes(p)) lista.push(p);
      });

      const primeiro = lista.findIndex((p) => img0.getAttribute("src") === p.imagem);
      if (primeiro > 0) lista = [...lista.slice(primeiro), ...lista.slice(0, primeiro)];
      if (lista.length < 2) return;

      const fc = document.createElement("div");
      fc.className = "fc";
      fc.setAttribute("role", "group");
      fc.setAttribute("aria-roledescription", "carrossel");
      fc.setAttribute("aria-label", `Fotos de ${btn.dataset.categoria}`);

      const slides = lista.map((p, i) => {
        const im = document.createElement("img");
        im.className = "fc-slide";
        im.alt = p.nome;
        im.width = 800;
        im.height = 1000;
        im.decoding = "async";
        if (i === 0) {
          im.src = p.imagem;
          im.classList.add("is-active");
        }
        fc.appendChild(im);
        return im;
      });

      const ui = document.createElement("div");
      ui.className = "fc-ui";
      const dots = lista.map((p, i) => {
        const d = document.createElement("button");
        d.type = "button";
        d.className = "fc-dot" + (i === 0 ? " is-active" : "");
        d.setAttribute("aria-label", `Ir para a foto ${i + 1}`);
        d.addEventListener("click", (e) => {
          e.stopPropagation();
          go(i, true);
        });
        ui.appendChild(d);
        return d;
      });
      fc.appendChild(ui);

      const mkBtn = (cls, icon, label, fn) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = `round-btn fc-btn ${cls}`;
        b.setAttribute("aria-label", label);
        b.innerHTML = icon;
        b.addEventListener("click", (e) => {
          e.stopPropagation();
          fn();
        });
        fc.appendChild(b);
      };

      let idx = 0;
      const load = (i) => {
        const s = slides[mod(i, slides.length)];
        if (!s.getAttribute("src")) s.src = lista[mod(i, slides.length)].imagem;
      };
      const go = (i, manual) => {
        idx = mod(i, slides.length);
        load(idx);
        load(idx + 1);
        slides.forEach((s, k) => s.classList.toggle("is-active", k === idx));
        dots.forEach((d, k) => d.classList.toggle("is-active", k === idx));
        if (manual) auto.restart();
      };

      mkBtn("prev", ICON_PREV, "Foto anterior", () => go(idx - 1, true));
      mkBtn("next", ICON_NEXT, "Próxima foto", () => go(idx + 1, true));

      inner.innerHTML = "";
      inner.appendChild(fc);

      const auto = makeAutoplay(fc, () => go(idx + 1), 4800);
      addSwipe(fc, () => go(idx - 1, true), () => go(idx + 1, true));
      fc.addEventListener("click", () => abrirProdutoModal(lista[idx].id, lista));
      load(1);
    });
  }

  /* ------------------------------------------------------------------------
     Carrossel de categorias (setas, arrastar com mouse, snap no toque)
     ------------------------------------------------------------------------ */
  function initCategoryScroller() {
    const track = $("#categoriaCards");
    const prev = $("[data-scroller='prev']");
    const next = $("[data-scroller='next']");
    if (!track) return;

    const update = () => {
      const max = track.scrollWidth - track.clientWidth - 2;
      if (prev) prev.disabled = track.scrollLeft <= 2;
      if (next) next.disabled = track.scrollLeft >= max;
    };
    const passo = () => Math.max(240, track.clientWidth * 0.7);

    prev?.addEventListener("click", () => track.scrollBy({ left: -passo(), behavior: "smooth" }));
    next?.addEventListener("click", () => track.scrollBy({ left: passo(), behavior: "smooth" }));
    track.addEventListener("scroll", update, { passive: true });
    addEventListener("resize", update);
    update();
    setTimeout(update, 400);

    // arrastar com o mouse
    let down = false;
    let startX = 0;
    let startLeft = 0;
    let moved = false;

    track.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      down = true;
      moved = false;
      startX = e.clientX;
      startLeft = track.scrollLeft;
    });
    addEventListener("pointermove", (e) => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 6) {
        moved = true;
        track.classList.add("dragging");
      }
      if (moved) track.scrollLeft = startLeft - dx;
    });
    const fim = () => {
      if (!down) return;
      down = false;
      track.classList.remove("dragging");
    };
    addEventListener("pointerup", fim);
    addEventListener("pointercancel", fim);
    track.addEventListener(
      "click",
      (e) => {
        if (moved) {
          e.stopPropagation();
          e.preventDefault();
          moved = false;
        }
      },
      true
    );
  }

  /* ------------------------------------------------------------------------
     Vitrine 3D (coverflow) com todas as peças
     ------------------------------------------------------------------------ */
  function initVitrine() {
    const stage = $("#vitrineStage");
    if (!stage) return;

    const n = PRODUTOS.length;
    const elAtual = $("#vitrineAtual");
    const elTotal = $("#vitrineTotal");
    const elNome = $("#vitrineNome");
    const elCat = $("#vitrineCat");
    const elProg = $("#vitrineProgress");
    const elAbrir = $("#vitrineAbrir");
    const pad = (v) => String(v).padStart(2, "0");

    const itens = PRODUTOS.map((p) => {
      const fig = document.createElement("figure");
      fig.className = "vitrine-item";
      const im = document.createElement("img");
      im.alt = p.nome;
      im.width = 800;
      im.height = 1000;
      im.draggable = false;
      im.decoding = "async";
      fig.appendChild(im);
      stage.appendChild(fig);
      return { fig, im, p };
    });

    elTotal.textContent = pad(n);
    let idx = 0;

    const layout = () => {
      const itemW = itens[0].fig.offsetWidth || 260;
      const step = Math.min(stage.clientWidth * 0.3, itemW * 0.7);

      itens.forEach(({ fig, im, p }, i) => {
        let o = i - idx;
        if (o > n / 2) o -= n;
        if (o < -n / 2) o += n;
        const abs = Math.abs(o);
        const visivel = abs <= 3;

        if (abs <= 4 && !im.getAttribute("src")) im.src = p.imagem; // carrega só os vizinhos

        fig.style.transform =
          `translate(-50%, -50%) translateX(${o * step}px) translateZ(${-abs * 130}px) ` +
          `rotateY(${clamp(-o, -3, 3) * 30}deg) scale(${1 - Math.min(abs, 3) * 0.05})`;
        fig.style.zIndex = String(20 - abs);
        fig.style.opacity = visivel ? String(1 - abs * 0.2) : "0";
        fig.style.pointerEvents = visivel ? "auto" : "none";
        fig.classList.toggle("is-active", o === 0);
      });

      const atual = PRODUTOS[idx];
      elAtual.textContent = pad(idx + 1);
      elCat.textContent = nomeCategoria(atual.categoria);
      elNome.textContent = atual.nome;
      elProg.style.setProperty("--v", ((idx + 1) / n).toFixed(4));
    };

    const go = (i, manual) => {
      idx = mod(i, n);
      layout();
      if (manual) auto.restart();
    };

    $("[data-vitrine='prev']")?.addEventListener("click", () => go(idx - 1, true));
    $("[data-vitrine='next']")?.addEventListener("click", () => go(idx + 1, true));
    elAbrir?.addEventListener("click", () => abrirProdutoModal(PRODUTOS[idx].id, PRODUTOS));

    // arrastar / tocar
    let down = false;
    let startX = 0;
    let acum = 0;
    let arrastou = false;
    let alvo = null;

    stage.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      down = true;
      arrastou = false;
      startX = e.clientX;
      acum = 0;
      alvo = e.target.closest(".vitrine-item");
    });
    stage.addEventListener("pointermove", (e) => {
      if (!down) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 8) {
        arrastou = true;
        stage.classList.add("dragging");
      }
      if (!arrastou) return;
      const limiar = Math.max(60, (itens[0].fig.offsetWidth || 260) * 0.38);
      while (dx - acum > limiar) {
        go(idx - 1, true);
        acum += limiar;
      }
      while (dx - acum < -limiar) {
        go(idx + 1, true);
        acum -= limiar;
      }
    });
    const soltar = () => {
      if (!down) return;
      down = false;
      stage.classList.remove("dragging");
      if (!arrastou && alvo) {
        const i = itens.findIndex((it) => it.fig === alvo);
        if (i === idx) abrirProdutoModal(PRODUTOS[idx].id, PRODUTOS);
        else if (i >= 0) go(i, true);
      }
      alvo = null;
    };
    stage.addEventListener("pointerup", soltar);
    stage.addEventListener("pointercancel", soltar);
    stage.addEventListener("pointerleave", () => {
      if (down && arrastou) soltar();
    });

    // teclado
    stage.tabIndex = 0;
    stage.setAttribute("role", "group");
    stage.setAttribute("aria-roledescription", "carrossel");
    stage.setAttribute("aria-label", "Vitrine de modelos. Use as setas do teclado para navegar.");
    stage.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        go(idx - 1, true);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        go(idx + 1, true);
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        abrirProdutoModal(PRODUTOS[idx].id, PRODUTOS);
      }
    });

    const auto = makeAutoplay(stage.closest(".vitrine"), () => go(idx + 1), 3600);
    addEventListener("resize", layout);
    layout();
  }

  /* ------------------------------------------------------------------------
     Inclinação 3D + spotlight que segue o mouse (cards, categorias, hero)
     ------------------------------------------------------------------------ */
  function initPointerFx() {
    if (!finePointer || reduce) return;

    let raf = 0;
    let ultimo = null;

    const resetar = (el) => {
      el.style.removeProperty("--rx");
      el.style.removeProperty("--ry");
    };

    document.addEventListener("pointermove", (e) => {
      const el = e.target.closest?.(".produto-card, .categoria-card, .hero-media");
      if (ultimo && ultimo !== el) resetar(ultimo);
      ultimo = el;
      if (!el) return;

      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        const y = (e.clientY - r.top) / r.height;
        el.style.setProperty("--mx", (x * 100).toFixed(1) + "%");
        el.style.setProperty("--my", (y * 100).toFixed(1) + "%");

        if (el.classList.contains("categoria-card")) return;
        const forca = el.classList.contains("hero-media") ? 6 : 8;
        el.style.setProperty("--rx", ((0.5 - y) * forca).toFixed(2) + "deg");
        el.style.setProperty("--ry", ((x - 0.5) * forca).toFixed(2) + "deg");
      });
    });

    document.documentElement.addEventListener("mouseleave", () => {
      if (ultimo) resetar(ultimo);
      ultimo = null;
    });
  }

  /* ------------------------------------------------------------------------
     Botões magnéticos (Magnet)
     ------------------------------------------------------------------------ */
  function initMagnetic() {
    if (!finePointer || reduce) return;
    $$(".btn-gold, .btn-outline, .btn-whatsapp:not(.btn-sm), .whatsapp-float").forEach((b) => {
      b.addEventListener("pointermove", (e) => {
        const r = b.getBoundingClientRect();
        const dx = (e.clientX - (r.left + r.width / 2)) * 0.22;
        const dy = (e.clientY - (r.top + r.height / 2)) * 0.32;
        b.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
      });
      b.addEventListener("pointerleave", () => {
        b.style.transform = "";
      });
    });
  }

  /* ------------------------------------------------------------------------
     Init
     ------------------------------------------------------------------------ */
  document.addEventListener("DOMContentLoaded", () => {
    initHeroReady();
    initSplit();
    initScroll();
    initScrollSpy();
    initMarquee();
    initCounters();
    initFadeCarousels();
    initCategoryScroller();
    initVitrine();
    initPointerFx();
    initMagnetic();
  });
})();
