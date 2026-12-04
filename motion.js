/* Açaí Millenium: animações extras (abertura, rolagem, partículas, contadores) */
(() => {
  const root = document.documentElement;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------- 1. Abertura com o selo (uma vez por visita) ---------- */
  const loader = $(".loader");
  window.introDone = new Promise(resolve => {
    if (!loader) return resolve();
    if (reduce || root.classList.contains("no-intro")) {
      loader.remove();
      return resolve();
    }
    try { sessionStorage.setItem("mlIntro", "1"); } catch (e) { /* modo privado */ }
    const ready = Promise.all([
      document.fonts ? document.fonts.ready : Promise.resolve(),
      new Promise(r => setTimeout(r, 1000)),
    ]);
    Promise.race([ready, new Promise(r => setTimeout(r, 2400))]).then(() => {
      loader.classList.add("is-leaving");
      setTimeout(resolve, 320);
      setTimeout(() => loader.remove(), 1300);
    });
  });

  /* ---------- 2. Títulos letra por letra ---------- */
  $$("[data-split]").forEach(h => {
    const text = h.textContent.trim().replace(/\s+/g, " ");
    h.setAttribute("aria-label", text);
    let i = 0;
    h.innerHTML = text.split(" ").map(word =>
      `<span class="w" aria-hidden="true">${[...word].map(c => `<span class="ch"><span style="--i:${i++}">${c}</span></span>`).join("")}</span>`
    ).join(" ");
    h.classList.add("split");
  });

  /* ---------- 3. Revelar ao rolar + contadores ---------- */
  const countUp = el => {
    const to = parseFloat(el.dataset.count);
    const fmt = el.dataset.format;
    const show = v => {
      if (fmt === "brl") el.textContent = v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
      else if (fmt === "mil") el.textContent = `${v.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} mil`;
      else el.textContent = Math.round(v).toLocaleString("pt-BR");
    };
    if (reduce) return show(to);
    const t0 = performance.now(), dur = 1300;
    const tick = now => {
      const p = clamp((now - t0) / dur, 0, 1);
      show(to * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  const targets = $$("[data-rv], [data-split], [data-count]");
  if ("IntersectionObserver" in window && !reduce) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        const el = e.target;
        el.classList.add("is-in");
        if (el.dataset.count) countUp(el);
        io.unobserve(el);
      });
    }, { threshold: 0.2, rootMargin: "0px 0px -8% 0px" });
    targets.forEach(el => io.observe(el));
  } else {
    targets.forEach(el => { el.classList.add("is-in"); if (el.dataset.count) countUp(el); });
  }

  /* ---------- 4. Rolagem: barra de progresso, topo esperto, parallax ---------- */
  const bar = $(".progress");
  const topbar = $(".topbar");
  const hero = $(".hero");
  const turboImg = $(".turbo__photo img");
  const turbo = $(".turbo");
  let lastY = window.scrollY, ticking = false;

  const onFrame = () => {
    ticking = false;
    const y = window.scrollY;
    const max = root.scrollHeight - innerHeight;
    if (bar) bar.style.transform = `scaleX(${max > 0 ? y / max : 0})`;

    /* esconde o topo descendo, mostra subindo */
    const bagOpen = document.body.style.overflow === "hidden";
    if (topbar && !bagOpen) {
      if (y > 420 && y > lastY + 4) topbar.classList.add("is-hidden");
      else if (y < lastY - 4 || y < 420) topbar.classList.remove("is-hidden");
    }

    if (!reduce) {
      if (hero) {
        const p = clamp(y / hero.offsetHeight, 0, 1);
        hero.style.setProperty("--p", p.toFixed(3));
      }
      if (turbo && turboImg) {
        const r = turbo.getBoundingClientRect();
        if (r.bottom > 0 && r.top < innerHeight) {
          const p = (innerHeight - r.top) / (innerHeight + r.height); /* 0..1 */
          turboImg.style.transform = `scale(1.14) translateY(${(p - 0.5) * -10}%)`;
        }
      }
    }
    lastY = y;
  };
  const requestFrame = () => { if (!ticking) { ticking = true; requestAnimationFrame(onFrame); } };
  window.addEventListener("scroll", requestFrame, { passive: true });
  window.addEventListener("resize", requestFrame);
  onFrame();

  /* ---------- 5. Faixa de sabores reage à rolagem ---------- */
  const track = $(".marquee__track");
  if (track && !reduce) {
    track.classList.add("is-driven");
    let x = 0, dir = 1, boost = 0, half = track.scrollWidth / 2, visible = true, prevY = window.scrollY;
    window.addEventListener("resize", () => { half = track.scrollWidth / 2; });
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(track);
    const loop = () => {
      const dy = window.scrollY - prevY;
      prevY = window.scrollY;
      if (dy) dir = dy > 0 ? 1 : -1;
      boost += (Math.min(Math.abs(dy), 90) * 0.22 - boost) * 0.08;
      if (visible && half) {
        x -= (0.55 + boost) * dir;
        if (x <= -half) x += half;
        if (x > 0) x -= half;
        track.style.transform = `translate3d(${x}px,0,0)`;
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  /* ---------- 6. Topo: luz e ingredientes seguem o mouse ---------- */
  if (hero && fine && !reduce) {
    let raf = 0, mx = 0, my = 0;
    hero.addEventListener("pointermove", e => {
      const r = hero.getBoundingClientRect();
      mx = (e.clientX - r.left) / r.width;
      my = (e.clientY - r.top) / r.height;
      if (!raf) raf = requestAnimationFrame(() => {
        raf = 0;
        hero.style.setProperty("--gx", `${(mx * 100).toFixed(1)}%`);
        hero.style.setProperty("--gy", `${(my * 100).toFixed(1)}%`);
        hero.style.setProperty("--mx", (mx - 0.5).toFixed(3));
        hero.style.setProperty("--my", (my - 0.5).toFixed(3));
      });
    });
    hero.addEventListener("pointerleave", () => {
      hero.style.setProperty("--mx", 0);
      hero.style.setProperty("--my", 0);
    });
  }

  /* ---------- 7. Botões magnéticos ---------- */
  if (fine && !reduce) {
    $$(".btn, .bag-btn, .vitrine__add").forEach(el => {
      el.addEventListener("pointermove", e => {
        const r = el.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2);
        const dy = e.clientY - (r.top + r.height / 2);
        el.style.translate = `${dx * 0.18}px ${dy * 0.3}px`;
      });
      el.addEventListener("pointerleave", () => { el.style.translate = ""; });
    });
  }

  /* ---------- 8. Estouro de bolinhas ao adicionar na sacola ---------- */
  if (!reduce) {
    const colors = ["#5A2A91", "#FFC31F", "#9B6AE0", "#FF86A8", "#E4D6FB"];
    document.addEventListener("click", e => {
      const btn = e.target.closest("[data-add]");
      if (!btn) return;
      const r = btn.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      for (let i = 0; i < 14; i++) {
        const d = document.createElement("span");
        d.className = "burst";
        const size = 5 + Math.random() * 7;
        Object.assign(d.style, {
          left: `${cx}px`, top: `${cy}px`, width: `${size}px`, height: `${size}px`,
          background: colors[i % colors.length],
        });
        document.body.appendChild(d);
        const ang = (Math.PI * 2 * i) / 14 + Math.random() * 0.5;
        const dist = 38 + Math.random() * 46;
        d.animate([
          { transform: "translate(-50%,-50%) scale(1)", opacity: 1 },
          { transform: `translate(calc(-50% + ${Math.cos(ang) * dist}px), calc(-50% + ${Math.sin(ang) * dist - 18}px)) scale(.2)`, opacity: 0 },
        ], { duration: 650 + Math.random() * 250, easing: "cubic-bezier(.2,.7,.3,1)" }).finished.finally(() => d.remove());
      }
    }, true);
  }
})();
