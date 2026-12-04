/* Açaí Millenium: cardápio, sacola e pedido no WhatsApp */
(() => {
  const WHATS = "5581999806958";
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  const PRODUTOS = [
    { id: "copo300", cat: "copo", nome: "Copo de 300ml", desc: "Açaí no copo, do jeito clássico.", preco: 13.99, img: "img/copo300.webp" },
    { id: "copo400", cat: "copo", nome: "Copo de 400ml", desc: "3 acompanhamentos e 1 calda.", preco: 15.99, img: "img/copo400.webp" },
    { id: "copo500", cat: "copo", nome: "Copo tradicional 500ml", desc: "3 acompanhamentos e 1 calda.", preco: 20.99, img: "img/copo300.webp", badge: "O maior" },
    { id: "garrafa-trad", cat: "garrafa", nome: "Garrafa tradicional 300ml", desc: "Açaí com leite condensado.", preco: 11.99, img: "img/garrafa-trad.webp" },
    { id: "garrafa-maracuja", cat: "garrafa", nome: "Garrafa mousse de maracujá", desc: "Açaí com recheio de mousse de maracujá. 300ml.", preco: 12.99, img: "img/garrafa-maracuja.webp" },
    { id: "garrafa-morango", cat: "garrafa", nome: "Garrafa mousse de morango", desc: "Açaí com recheio de mousse de morango. 300ml.", preco: 12.99, img: "img/garrafa-morango.webp" },
    { id: "garrafa-napolitano", cat: "garrafa", nome: "Garrafa Premium Napolitano", desc: "Leite ninho, mousse de morango e Nutella. 300ml.", preco: 14.99, img: "img/garrafa-napolitano.webp", badge: "Premium" },
    { id: "garrafa-ninho", cat: "garrafa", nome: "Garrafa Premium Leite Ninho", desc: "Açaí com recheio de leite ninho. 300ml.", preco: 14.99, img: "img/garrafa-ninho.webp", badge: "Premium" },
    { id: "garrafa-nutella", cat: "garrafa", nome: "Garrafa Premium Nutella", desc: "Açaí com recheio de Nutella. 300ml.", preco: 14.99, img: "img/garrafa-nutella.webp", badge: "Premium" },
    { id: "turbinada", cat: "turbinada", nome: "Garrafa turbinada 300ml", desc: "Leite em pó, leite condensado, farinha de amendoim, granola, paçoca e 1 mousse à sua escolha.", preco: 16.99, img: "img/turbinada.webp", badge: "Mais completa" },
  ];
  const byId = Object.fromEntries(PRODUTOS.map(p => [p.id, p]));
  const brl = v => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  /* ---------- Entrada do hero ---------- */
  const heroImg = $(".vitrine__item img");
  /* espera a abertura (motion.js) terminar antes de lançar o topo */
  Promise.race([
    Promise.all([
      document.fonts ? document.fonts.ready : Promise.resolve(),
      heroImg && !heroImg.complete ? new Promise(r => { heroImg.onload = heroImg.onerror = r; }) : Promise.resolve(),
      window.introDone || Promise.resolve(),
    ]),
    new Promise(r => setTimeout(r, 3200)),
  ]).then(() => requestAnimationFrame(() => document.documentElement.classList.add("is-loaded")));

  /* ---------- Vitrine 3D de garrafas ---------- */
  const ring = $("[data-ring]");
  if (ring) {
    const vitrine = $("[data-vitrine]");
    const items = $$(".vitrine__item", ring);
    const N = items.length;
    const step = 360 / N;
    const label = $(".vitrine__label");
    const nameEl = $("[data-v-name]");
    const priceEl = $("[data-v-price]");
    const addBtn = $("[data-v-add]");
    let idx = 0, rot = 0, paused = false, dragging = false;

    items.forEach((it, i) => it.style.setProperty("--a", `${i * step}deg`));
    const setRadius = () => {
      const w = ring.offsetWidth;
      ring.style.setProperty("--r", `${Math.round(w * 2.5)}px`);
    };
    setRadius();
    window.addEventListener("resize", setRadius);

    const paint = () => {
      items.forEach((it, i) => {
        let d = (((i - idx) % N) + N) % N;
        d = Math.min(d, N - d);
        it.style.setProperty("--b", d === 0 ? 1 : d === 1 ? 0.55 : d === 2 ? 0.32 : 0.2);
        it.style.setProperty("--s", d === 0 ? 1 : 0.75);
        it.classList.toggle("is-front", d === 0);
      });
      const f = items[idx];
      nameEl.textContent = f.dataset.name;
      priceEl.textContent = f.dataset.price;
      addBtn.dataset.add = f.dataset.id;
      addBtn.setAttribute("aria-label", `Adicionar ${f.dataset.name} à sacola`);
      label.classList.remove("is-swap");
      void label.offsetWidth;
      label.classList.add("is-swap");
    };
    const go = n => {
      if (n) {
        rot -= n * step;
        idx = (((idx + n) % N) + N) % N;
        paint();
      }
      ring.style.setProperty("--rot", `${rot}deg`);
    };
    paint();

    $("[data-next]").addEventListener("click", () => go(1));
    $("[data-prev]").addEventListener("click", () => go(-1));
    vitrine.addEventListener("keydown", e => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    });

    /* pausa quando a pessoa está olhando ou mexendo */
    vitrine.addEventListener("pointerenter", () => { paused = true; });
    vitrine.addEventListener("pointerleave", () => { paused = false; });
    vitrine.addEventListener("focusin", () => { paused = true; });
    vitrine.addEventListener("focusout", () => { paused = false; });

    /* arrastar para girar */
    let startX = 0, delta = 0;
    ring.addEventListener("pointerdown", e => {
      dragging = true; startX = e.clientX; delta = 0;
      ring.classList.add("is-dragging");
      ring.setPointerCapture(e.pointerId);
    });
    ring.addEventListener("pointermove", e => {
      if (!dragging) return;
      delta = (e.clientX - startX) * 0.35;
      ring.style.setProperty("--rot", `${rot + delta}deg`);
    });
    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      ring.classList.remove("is-dragging");
      go(Math.round(-delta / step));
    };
    ring.addEventListener("pointerup", endDrag);
    ring.addEventListener("pointercancel", endDrag);

    if (!reduceMotion) {
      setTimeout(() => {
        setInterval(() => {
          if (!paused && !dragging && document.visibilityState === "visible") go(1);
        }, 2800);
      }, 1800);
    }
  }

  /* ---------- Topo sólido ao rolar ---------- */
  const topbar = $(".topbar");
  const onScroll = () => topbar.classList.toggle("is-solid", window.scrollY > 40);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  /* ---------- Aberto agora? (horário de Recife) ---------- */
  const status = $("[data-status]");
  const statusText = $("[data-status-text]");
  const updateStatus = () => {
    const h = +new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Recife", hour: "numeric", hourCycle: "h23" }).format(new Date());
    const open = h >= 14 && h < 21;
    status.classList.toggle("is-open", open);
    statusText.textContent = open ? "Aberto agora, até as 21h" : h < 14 ? "Fechado agora, abre hoje às 14h" : "Fechado agora, abre amanhã às 14h";
  };
  updateStatus();
  setInterval(updateStatus, 60000);

  /* ---------- Cardápio ---------- */
  const grid = $("[data-grid]");
  const plusIcon = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';
  grid.innerHTML = PRODUTOS.map(p => `
    <li class="card" data-cat="${p.cat}">
      <div class="card__media">
        <img src="${p.img}" alt="${p.nome}" width="450" height="600" loading="lazy">
        ${p.badge ? `<span class="card__badge">${p.badge}</span>` : ""}
      </div>
      <div class="card__body">
        <h3 class="card__name">${p.nome}</h3>
        <p class="card__desc">${p.desc}</p>
        <div class="card__foot">
          <span class="price">${brl(p.preco)}</span>
          <button class="add" type="button" data-add="${p.id}" aria-label="Adicionar ${p.nome} à sacola">${plusIcon}<span>Adicionar</span></button>
        </div>
      </div>
    </li>`).join("");

  /* Revelar ao rolar */
  const io = "IntersectionObserver" in window ? new IntersectionObserver(entries => {
    let i = 0;
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.style.setProperty("--d", `${Math.min(i++, 6) * 0.07}s`);
      e.target.classList.add("is-in");
      io.unobserve(e.target);
    });
  }, { threshold: 0.15, rootMargin: "0px 0px -40px 0px" }) : null;
  const reveal = el => io ? io.observe(el) : el.classList.add("is-in");
  $$(".card", grid).forEach(reveal);
  const layers = $("[data-layers]");
  if (layers) reveal(layers);

  /* Inclinação 3D nas fotos */
  if (canHover && !reduceMotion) {
    $$(".card__media").forEach(m => {
      const img = $("img", m);
      m.addEventListener("pointermove", e => {
        const r = m.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        img.style.transition = "transform .12s linear";
        img.style.transform = `scale(1.08) rotateY(${x * 8}deg) rotateX(${-y * 8}deg)`;
      });
      m.addEventListener("pointerleave", () => {
        img.style.transition = "";
        img.style.transform = "";
      });
    });
  }

  /* Filtros com pílula deslizante */
  const tabs = $$(".filters [role=tab]");
  const pill = $(".filters__pill");
  const movePill = btn => {
    pill.style.width = `${btn.offsetWidth}px`;
    pill.style.transform = `translateX(${btn.offsetLeft}px)`;
  };
  const applyFilter = btn => {
    tabs.forEach(t => t.setAttribute("aria-selected", String(t === btn)));
    movePill(btn);
    const f = btn.dataset.filter;
    let i = 0;
    $$(".card", grid).forEach(c => {
      const show = f === "todos" || c.dataset.cat === f;
      c.classList.toggle("is-hidden", !show);
      if (show) {
        c.classList.remove("is-in");
        c.style.setProperty("--d", `${Math.min(i++, 8) * 0.05}s`);
        void c.offsetWidth;
        c.classList.add("is-in");
      }
    });
  };
  tabs.forEach(t => t.addEventListener("click", () => applyFilter(t)));
  $(".filters").addEventListener("keydown", e => {
    const i = tabs.findIndex(t => t.getAttribute("aria-selected") === "true");
    const n = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!n) return;
    const next = tabs[(i + n + tabs.length) % tabs.length];
    next.focus();
    applyFilter(next);
  });
  const initPill = () => movePill(tabs.find(t => t.getAttribute("aria-selected") === "true"));
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(initPill);
  window.addEventListener("resize", initPill);

  /* ---------- Sacola ---------- */
  const bag = new Map();
  const bagEl = $("#sacola");
  const scrim = $("[data-scrim]");
  const bagBtn = $(".bag-btn");
  const countEl = $("[data-bag-count]");
  const listEl = $("[data-bag-list]");
  const emptyEl = $("[data-bag-empty]");
  const formEl = $("[data-bag-form]");
  const totalEl = $("[data-bag-total]");
  const toast = $("[data-toast]");
  let lastFocus = null;
  let toastTimer;

  const total = () => [...bag].reduce((s, [id, q]) => s + byId[id].preco * q, 0);

  const showToast = msg => {
    toast.textContent = msg;
    toast.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("is-on"), 2200);
  };

  const render = () => {
    const count = [...bag.values()].reduce((s, q) => s + q, 0);
    countEl.textContent = count;
    totalEl.textContent = brl(total());
    emptyEl.hidden = count > 0;
    formEl.hidden = count === 0;
    listEl.innerHTML = [...bag].map(([id, q]) => {
      const p = byId[id];
      return `<li class="bag-item" data-id="${id}">
        <img src="${p.img}" alt="" width="60" height="72">
        <div><p class="bag-item__name">${p.nome}</p><p class="bag-item__price">${brl(p.preco * q)}</p></div>
        <div class="qty">
          <button type="button" data-dec aria-label="Tirar um: ${p.nome}">−</button>
          <span>${q}</span>
          <button type="button" data-inc aria-label="Mais um: ${p.nome}">+</button>
        </div>
      </li>`;
    }).join("");
  };

  const openBag = () => {
    lastFocus = document.activeElement;
    scrim.hidden = false;
    requestAnimationFrame(() => scrim.classList.add("is-on"));
    bagEl.classList.add("is-open");
    bagEl.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    setTimeout(() => bagEl.focus(), 50);
  };
  const closeBag = () => {
    scrim.classList.remove("is-on");
    bagEl.classList.remove("is-open");
    bagEl.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    setTimeout(() => { scrim.hidden = true; }, 300);
    if (lastFocus) lastFocus.focus();
  };

  const flyToBag = srcImg => {
    if (reduceMotion || !srcImg) return Promise.resolve();
    const from = srcImg.getBoundingClientRect();
    const to = bagBtn.getBoundingClientRect();
    if (from.bottom < 0 || from.top > innerHeight) return Promise.resolve();
    const fly = document.createElement("img");
    fly.src = srcImg.currentSrc || srcImg.src;
    fly.className = "flyer";
    fly.alt = "";
    Object.assign(fly.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` });
    document.body.appendChild(fly);
    const dx = to.left + to.width / 2 - (from.left + from.width / 2);
    const dy = to.top + to.height / 2 - (from.top + from.height / 2);
    const s = 36 / from.width;
    return fly.animate([
      { transform: "translate(0,0) scale(1) rotate(0)", opacity: 1, borderRadius: "16px" },
      { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 90}px) scale(${(1 + s) / 2.2}) rotate(-12deg)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${dx}px, ${dy}px) scale(${s}) rotate(8deg)`, opacity: 0.6, borderRadius: "50%" },
    ], { duration: 750, easing: "cubic-bezier(.5,0,.3,1)" }).finished.finally(() => fly.remove());
  };

  const bump = () => {
    bagBtn.classList.remove("is-bump");
    void bagBtn.offsetWidth;
    bagBtn.classList.add("is-bump");
  };

  const add = btn => {
    const id = btn.dataset.add;
    const p = byId[id];
    if (!p) return;
    bag.set(id, (bag.get(id) || 0) + 1);
    const card = btn.closest(".card");
    const img = card ? $(".card__media img", card) : btn.closest(".vitrine") ? $(".vitrine__item.is-front img") : $(".turbo__photo img");
    showToast(`${p.nome} na sacola`);
    if (btn.classList.contains("add")) {
      const label = $("span", btn);
      btn.classList.add("is-done");
      label.textContent = "Adicionado";
      setTimeout(() => { btn.classList.remove("is-done"); label.textContent = "Adicionar"; }, 1400);
    }
    flyToBag(img).then(() => { render(); bump(); });
  };

  document.addEventListener("click", e => {
    const addBtn = e.target.closest("[data-add]");
    if (addBtn) return add(addBtn);
    if (e.target.closest("[data-open-bag]")) return openBag();
    if (e.target.closest("[data-close-bag]") || e.target === scrim) return closeBag();
    const item = e.target.closest(".bag-item");
    if (!item) return;
    const id = item.dataset.id;
    if (e.target.closest("[data-inc]")) bag.set(id, bag.get(id) + 1);
    if (e.target.closest("[data-dec]")) {
      const q = bag.get(id) - 1;
      if (q > 0) bag.set(id, q); else bag.delete(id);
    }
    render();
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && bagEl.classList.contains("is-open")) closeBag();
  });

  formEl.addEventListener("submit", e => {
    e.preventDefault();
    const d = new FormData(formEl);
    const obs = d.get("obs").trim();
    const msg = [
      "Olá, Millenium! 💜 Quero fazer um pedido:",
      "",
      ...[...bag].map(([id, q]) => `• ${q}x ${byId[id].nome} (${brl(byId[id].preco * q)})`),
      "",
      `Total dos itens: ${brl(total())}`,
      `Nome: ${d.get("nome").trim()}`,
      `Endereço: ${d.get("endereco").trim()}`,
      `Pagamento: ${d.get("pagamento")}`,
      ...(obs ? [`Observação: ${obs}`] : []),
    ].join("\n");
    window.open(`https://wa.me/${WHATS}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
  });

  render();
  $("[data-year]").textContent = new Date().getFullYear();
})();
