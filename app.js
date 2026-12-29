(async () => {
  const $ = s => document.querySelector(s);
  const FX = window.Sakuga || { burst() {}, slash() {}, impact() {}, shake() {}, stageFlash() {} };
  const D = await (await fetch("data/site.json")).json();
  const M = D.m;
  const [T, IMG, TY, YR, GN, ST, SC, ID, LK] = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  const PAGE = 48;
  const STAGE_MS = 5500;
  const DIR = ["data/manga/", "data/anime/"];
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const TYPES = [
    ["Manga", "Manhwa", "Manhua"],
    ["Anime series", "Anime movie", "OVA", "Web anime", "Anime special"],
  ];
  const KINDS = [
    ["All"],
    ["Manga", 0, 0],
    ["Manhwa", 0, 1],
    ["Manhua", 0, 2],
    ["Anime", 1, -1],
    ["Movies", 1, 1],
  ];
  const FREEW = ["Free chapters", "Free"];
  const SITE = {
    VIZ: "VIZ",
    tappytoon: "Tappytoon",
    iQ: "iQIYI",
    OMOI: "Omoi",
    WEBCOMICS: "WebComics",
    MANGATOON: "MangaToon",
  };

  const esc = s =>
    String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const norm = s =>
    s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const n = x => x.toLocaleString("en-US");
  const pad2 = x => String(x).padStart(2, "0");

  const TOTAL = M[0].total + M[1].total;
  document.querySelectorAll("[data-total]").forEach(e => {
    e.textContent = n(TOTAL);
  });

  const rawMangaUrl = u =>
    u.startsWith("http")
      ? u
      : "https://images.mangabaka.dev/" +
        [...u.slice(0, 8)].join("/") +
        "/" +
        u.slice(8, 12) +
        "/" +
        u.slice(12, 16) +
        "/" +
        u.slice(16, 20) +
        "/" +
        u.slice(20);

  const mpic = (u, w) => {
    const full = rawMangaUrl(u);
    return `https://cdn.mangabaka.org/plain/w${w}/${btoa(unescape(encodeURIComponent(full)))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "")}.webp`;
  };

  const cover = (r, w = 240) =>
    r.z
      ? "https://cdn.myanimelist.net/images/anime/" + r[IMG].replace(/\.jpg$/, w > 240 ? "l.webp" : ".webp")
      : mpic(r[IMG], w);

  const fallbackCover = (r, w = 240) => (r.z ? (w > 240 ? cover(r, 240) : "") : rawMangaUrl(r[IMG]));
  const home = r => (r[ID] ? (r.z ? "https://myanimelist.net/anime/" : "https://mangabaka.org/") + r[ID] : "");
  const tag = (z, a) => {
    for (const r of a) r.z = z;
    return a;
  };

  M.forEach((m, z) => tag(z, m.top));
  D.rails.forEach(r => tag(r[1], r[2]));
  D.hero.forEach(h => (h.r.z = h.z));

  const got = [{}, {}];
  const wait = [{}, {}];
  const shard = (z, i) =>
    got[z][i]
      ? Promise.resolve(got[z][i])
      : (wait[z][i] ??= fetch(DIR[z] + i + ".json")
          .then(r => {
            if (!r.ok) throw Error(r.status);
            return r.json();
          })
          .then(d => {
            for (const r of d) {
              r.z = z;
              r.k = norm(r[T]);
            }
            return (got[z][i] = d);
          })
          .catch(e => {
            delete wait[z][i];
            throw e;
          }));

  const mix = (a, b) => {
    const o = [];
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      if (a[i]) o.push(a[i]);
      if (b[i]) o.push(b[i]);
    }
    return o;
  };

  const all = async zs => {
    const w = zs.flatMap(z => [...Array(M[z].shards).keys()].map(i => [z, i]));
    const q = w.slice();
    await Promise.all(
      [1, 2, 3, 4].map(async () => {
        while (q.length) await shard(...q.shift());
      })
    );
    const S = zs.map(z => [...Array(M[z].shards).keys()].flatMap(i => got[z][i]));
    return zs.length < 2 ? S[0] : mix(...S);
  };

  const at = async i => {
    const A = M[1].total;
    const z = i < 2 * A ? i % 2 : 0;
    const j = i < 2 * A ? i >> 1 : i - A;
    return (await shard(z, (j / M[z].size) | 0))[j % M[z].size];
  };

  const reg = [];
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem("koma.saved") || "{}");
  } catch {}
  const sk = r => r.z + ":" + r[ID] + ":" + r[T];

  const savedCountEl = $("#savedCount");
  const updateSavedBadge = (animate = false) => {
    const total = Object.keys(saved).length;
    savedCountEl.textContent = total;
    if (animate) {
      savedCountEl.classList.remove("bump");
      void savedCountEl.offsetWidth;
      savedCountEl.classList.add("bump");
    }
  };
  updateSavedBadge(false);

  const syncSaveButtons = (key, isSaved) => {
    document.querySelectorAll(`[data-skey="${CSS.escape(key)}"]`).forEach(btn => {
      btn.setAttribute("aria-pressed", String(isSaved));
      const lbl = btn.querySelector("[data-slabel]");
      if (lbl) lbl.textContent = isSaved ? "Saved" : "Save title";
    });
  };

  const toggleSave = (r, triggerBtn) => {
    const key = sk(r);
    if (saved[key]) delete saved[key];
    else saved[key] = [r.z, r.slice()];
    try {
      localStorage.setItem("koma.saved", JSON.stringify(saved));
    } catch {}
    const isSaved = !!saved[key];
    syncSaveButtons(key, isSaved);
    updateSavedBadge(true);
    if (triggerBtn && triggerBtn.classList.contains("save")) {
      triggerBtn.classList.remove("pop");
      void triggerBtn.offsetWidth;
      triggerBtn.classList.add("pop");
    }
    if (st.mine) apply();
  };

  /* Scroll-reveal observer */
  const revealObs = calm
    ? null
    : new IntersectionObserver(
        entries => {
          for (const e of entries) {
            if (e.isIntersecting) {
              e.target.classList.add("in");
              revealObs.unobserve(e.target);
            }
          }
        },
        { threshold: 0.06, rootMargin: "0px 0px -24px 0px" }
      );

  const observeReveals = root => {
    const targets = root.querySelectorAll(".rail, .card-reveal:not(.in)");
    if (!revealObs) {
      targets.forEach(el => el.classList.add("in"));
      return;
    }
    targets.forEach(el => revealObs.observe(el));
  };

  /* Floating header scroll sentinel (no scroll event listener) */
  const topbar = $("#topbar");
  new IntersectionObserver(
    entries => {
      topbar.classList.toggle("scrolled", !entries[0].isIntersecting);
    },
    { threshold: 0 }
  ).observe($("#topSentinel"));

  /* Card renderer */
  const card = (r, idx = 0, reveal = false) => {
    const i = reg.push(r) - 1;
    const key = sk(r);
    const score = r[SC] ? `<span class="score-pill">${(r[SC] / 10).toFixed(1)}</span>` : "";
    const fb = fallbackCover(r, 480);
    const delay = reveal ? ` style="--d:${Math.min(idx % 12, 8) * 32}ms"` : "";
    return `<article class="card${reveal ? " card-reveal" : ""}"${delay}>
      <button class="open" data-i="${i}">
        <span class="pic" data-fallback="${esc(r[T])}">
          <img src="${esc(cover(r))}"${fb ? ` data-fb="${esc(fb)}"` : ""} alt="${esc(r[T])} cover" width="200" height="300" loading="lazy" decoding="async">
        </span>
        <span class="card-body">
          <span class="t">${esc(r[T])}</span>
          <span class="m">${TYPES[r.z][r[TY]]}${r[YR] ? " · " + r[YR] : ""}</span>
        </span>
      </button>
      ${score}
      <button class="save" data-s="${i}" data-skey="${esc(key)}" aria-label="Save ${esc(r[T])}" aria-pressed="${!!saved[key]}">
        <svg class="ico" viewBox="0 0 24 24"><path d="M6.5 4h11v16.5L12 16.4l-5.5 4.1z"/></svg>
      </button>
    </article>`;
  };

  /* ==========================================================================
     CINEMA STAGE HERO
     ========================================================================== */
  const nice = t =>
    (t === t.toUpperCase() ? t.toLowerCase().replace(/(^|[\s-])\p{L}/gu, c => c.toUpperCase()) : t).split(":")[0];

  const featured = D.hero.slice(0, 6);
  const stageIdxWrap = $("#stageIndex");
  const stageSlides = $("#stageSlides");
  const stageHud = $("#stageHud");
  const stageCounter = $("#stageCounter");
  const stageEl = $("#reel");

  stageIdxWrap.style.setProperty("--stage-ms", STAGE_MS + "ms");

  const featuredIndices = featured.map(h => reg.push(h.r) - 1);

  stageSlides.innerHTML = featured
    .map(
      (h, i) => `<div class="stage-slide${i === 0 ? " on" : ""}" data-slide="${i}">
        <img src="${h.img}" alt="${esc(nice(h.r[T]))} featured artwork" style="object-position:50% ${h.y}%">
      </div>`
    )
    .join("");

  stageIdxWrap.innerHTML = featured
    .map(
      (h, i) => `<button type="button" class="idx-row${i === 0 ? " on" : ""}" role="tab" aria-selected="${i === 0}" data-stage="${i}">
        <span class="idx-top">
          <span class="idx-num">${pad2(i + 1)}</span>
          <span class="idx-meta">${h.r[YR] || ""}</span>
        </span>
        <span class="idx-name">${esc(nice(h.r[T]))}</span>
      </button>`
    )
    .join("");

  const slideEls = [...stageSlides.children];
  const idxRows = [...stageIdxWrap.children];
  let on = 0;
  let stageTimer = null;

  const renderHud = i => {
    const h = featured[i];
    const r = h.r;
    const regIdx = featuredIndices[i];
    const m = M[r.z];
    const gs = m.genres.filter((_, gi) => r[GN] & (1 << gi)).slice(0, 3);
    const L = (r[LK] || []).slice().sort((a, b) => m.free[b[0]] - m.free[a[0]]);
    const topSite = L[0] ? SITE[m.sites[L[0][0]]] || m.sites[L[0][0]] : "";
    const topFree = L[0] && m.free[L[0][0]];
    const key = sk(r);
    const isSaved = !!saved[key];
    const fb = fallbackCover(r, 480);

    const facts = [
      TYPES[h.z][r[TY]],
      r[YR] || "",
      ["", "Ongoing", "Completed"][r[ST]],
      r[SC] ? "★ " + (r[SC] / 10).toFixed(1) : "",
    ]
      .filter(Boolean)
      .join(" · ");

    stageCounter.textContent = `${pad2(i + 1)} / ${pad2(featured.length)}`;
    stageHud.innerHTML = `
      <button type="button" class="deck-poster" data-i="${regIdx}" aria-label="Open ${esc(nice(r[T]))}">
        <img src="${esc(cover(r, 480))}"${fb ? ` data-fb="${esc(fb)}"` : ""} alt="${esc(nice(r[T]))} cover">
      </button>
      <div class="deck-info">
        <p class="stage-facts">${esc(facts)}</p>
        <h2 class="stage-title">${esc(nice(r[T]))}</h2>
        <div class="deck-tags">
          ${topSite ? `<span class="deck-tag platform">${esc(topSite)}${topFree ? " · Free" : ""}</span>` : ""}
          ${gs.map(g => `<span class="deck-tag">${esc(g)}</span>`).join("")}
        </div>
      </div>
      <div class="deck-actions">
        <button type="button" class="pill-btn" data-s="${regIdx}" data-skey="${esc(key)}" aria-pressed="${isSaved}">
          <svg class="ico" viewBox="0 0 24 24"><path d="M6.5 4h11v16.5L12 16.4l-5.5 4.1z"/></svg>
          <span data-slabel>${isSaved ? "Saved" : "Save"}</span>
        </button>
        <button type="button" class="cta-pill" data-i="${regIdx}">
          <span>Open title</span>
          <span class="cta-orb" aria-hidden="true">
            <svg class="ico" viewBox="0 0 24 24"><path d="M7 17 17 7M9 7h8v8"/></svg>
          </span>
        </button>
      </div>`;
  };

  const setStage = (nextIdx, resetTimer = true) => {
    const prev = on;
    on = (nextIdx + featured.length) % featured.length;

    slideEls.forEach((s, j) => {
      s.classList.toggle("prev", j === prev && j !== on);
      s.classList.toggle("on", j === on);
    });

    idxRows.forEach((row, j) => {
      const active = j === on;
      row.classList.remove("on");
      if (active) {
        void row.offsetWidth;
        row.classList.add("on");
      }
      row.setAttribute("aria-selected", String(active));
    });

    renderHud(on);
    if (prev !== on) FX.stageFlash();
    if (resetTimer) startStage();
  };

  const stopStage = () => {
    clearInterval(stageTimer);
    stageTimer = null;
    stageIdxWrap.classList.add("paused");
  };

  const startStage = () => {
    clearInterval(stageTimer);
    stageIdxWrap.classList.remove("paused");
    if (!calm) {
      stageTimer = setInterval(() => setStage(on + 1, false), STAGE_MS);
    }
  };

  idxRows.forEach((row, i) => {
    row.addEventListener("pointerenter", e => {
      if (e.pointerType === "mouse" && i !== on) setStage(i, false);
      stopStage();
    });
    row.addEventListener("click", e => {
      FX.burst(e.clientX, e.clientY, 0.85);
      FX.slash(e.clientX, e.clientY, -0.35, 0.85);
      setStage(i, true);
    });
  });

  stageSlides.addEventListener("click", e => {
    const r = featured[on].r;
    FX.burst(e.clientX, e.clientY, 1.35);
    FX.slash(e.clientX, e.clientY, -0.45, 1.25);
    FX.impact("normal");
    FX.shake(false);
    need(() => detail(r), ban(r));
  });

  setTimeout(() => $("#lead").classList.add("entered"), 1100);

  $("#stagePrev").addEventListener("click", e => {
    FX.burst(e.clientX, e.clientY, 0.8);
    setStage(on - 1, true);
  });
  $("#stageNext").addEventListener("click", e => {
    FX.burst(e.clientX, e.clientY, 0.8);
    setStage(on + 1, true);
  });

  stageEl.addEventListener("pointerenter", stopStage);
  stageEl.addEventListener("pointerleave", startStage);
  stageIdxWrap.addEventListener("pointerleave", startStage);
  document.addEventListener("visibilitychange", () => (document.hidden ? stopStage() : startStage()));

  renderHud(0);
  startStage();
  window.reelTo = setStage;

  /* ==========================================================================
     CURATED DISCOVERY RAILS
     ========================================================================== */
  const arrow = d => `<svg class="ico" viewBox="0 0 24 24"><path d="${d}"/></svg>`;
  $("#rails").innerHTML = D.rails
    .map(
      ([title, , items], idx) => `<section class="rail">
        <div class="rh">
          <div class="rh-left">
            <span class="rh-idx">${pad2(idx + 1)}</span>
            <h2>${esc(title)}</h2>
          </div>
          <div class="nav">
            <button type="button" class="icon-orb" data-go="-1" aria-label="Scroll ${esc(title)} backward">${arrow("m14.5 6-6 6 6 6")}</button>
            <button type="button" class="icon-orb" data-go="1" aria-label="Scroll ${esc(title)} forward">${arrow("m9.5 6 6 6-6 6")}</button>
          </div>
        </div>
        <div class="track">${items.map((r, j) => card(r, j, false)).join("")}</div>
      </section>`
    )
    .join("");

  observeReveals($("#rails"));
  const FIX = reg.length;

  /* ==========================================================================
     CATALOG ENGINE, SLIDING KIND PILL & SKELETONS
     ========================================================================== */
  const G = M[0].genres.filter(g => M[1].genres.includes(g));
  const grid = $("#grid");
  const s0 = { q: "", kind: 0, genre: "", status: 0, sort: "pop", off: false, mine: false };
  let st = { ...s0 };
  let list = null;
  let shown = 0;
  let run = 0;

  const plain = () => !st.q && !st.kind && !st.genre && !st.status && st.sort === "pop" && !st.off && !st.mine;

  const renderSkeletons = (count = 12) => {
    grid.innerHTML = Array.from(
      { length: count },
      () => `<div class="skel-card" aria-hidden="true"><div class="skel-pic"></div><div class="skel-line"></div><div class="skel-line short"></div></div>`
    ).join("");
  };

  const fail = () => {
    $("#count").textContent = "Connection error loading catalog shards. Try again.";
    $("#more").hidden = false;
  };

  const tagSaved = () =>
    Object.values(saved).map(([z, r]) => {
      const copy = r.slice();
      copy.z = z;
      return copy;
    });

  async function apply() {
    const me = ++run;
    reg.length = FIX;
    shown = 0;

    const front = !st.q && !st.mine;
    $("#lead").hidden = !front;
    $("#rails").hidden = !front;
    $("#shelfT").textContent = st.mine ? "Saved library" : st.q ? `Results for “${st.q}”` : "Full catalog";

    if (plain()) {
      list = null;
      $("#count").textContent = `${n(TOTAL)} titles indexed`;
      const a = mix(M[0].top.slice(0, PAGE / 2), M[1].top.slice(0, PAGE / 2));
      grid.innerHTML = a.map((r, i) => card(r, i, true)).join("");
      observeReveals(grid);
      shown = PAGE;
      $("#more").hidden = false;
      return;
    }

    $("#count").textContent = `Indexing ${n(TOTAL)} titles…`;
    renderSkeletons(12);

    const K = KINDS[st.kind];
    let a;
    try {
      a = st.mine ? tagSaved() : await all(st.kind ? [K[1]] : [0, 1]);
    } catch {
      return fail();
    }
    if (me !== run) return;

    const q = norm(st.q);
    const g = M.map(m => {
      const i = m.genres.indexOf(st.genre);
      return i < 0 ? 0 : 1 << i;
    });

    a = a.filter(
      r =>
        (!q || (r.k ??= norm(r[T])).includes(q)) &&
        (!st.kind || (r.z === K[1] && (K[2] < 0 || r[TY] === K[2]))) &&
        (!st.genre || r[GN] & g[r.z]) &&
        (!st.status || r[ST] === st.status) &&
        (!st.off || r[LK])
    );

    if (q) {
      a = a
        .map((r, i) => [
          r.k === q ? 0 : r.k.startsWith(q + " ") ? 1 : r.k.startsWith(q) ? 2 : (" " + r.k).includes(" " + q) ? 3 : 4,
          i,
          r,
        ])
        .sort((x, y) => x[0] - y[0] || x[1] - y[1])
        .map(x => x[2]);
    }

    if (st.sort === "az") a.sort((x, y) => ((x.k ??= norm(x[T])) < (y.k ??= norm(y[T])) ? -1 : x.k > y.k ? 1 : 0));
    if (st.sort === "new") a.sort((x, y) => y[YR] - x[YR]);
    if (st.sort === "top") a = a.filter(r => r[SC]).sort((x, y) => y[SC] - x[SC]);

    list = a;
    $("#count").textContent = a.length
      ? `${n(a.length)} ${a.length === 1 ? "title" : "titles"}`
      : st.mine
      ? "0 saved titles"
      : "0 matching titles";

    if (!a.length) {
      grid.innerHTML = `<div class="empty-state">
        <h3>${st.mine ? "Your library is empty" : "No matching titles"}</h3>
        <p>${
          st.mine
            ? "Tap the bookmark icon on any cover to pin titles to your reading and watch queue."
            : "Try a shorter keyword or loosen your active format, genre, or status filters."
        }</p>
      </div>`;
      $("#more").hidden = true;
      return;
    }

    grid.innerHTML = a.slice(0, PAGE).map((r, i) => card(r, i, true)).join("");
    observeReveals(grid);
    shown = PAGE;
    $("#more").hidden = shown >= a.length;
  }

  let busy = false;
  async function more() {
    if (busy) return;
    busy = true;
    const me = run;
    try {
      const b = list
        ? list.slice(shown, shown + PAGE)
        : await Promise.all([...Array(Math.min(PAGE, TOTAL - shown))].map((_, k) => at(shown + k)));
      if (me === run) {
        grid.insertAdjacentHTML("beforeend", b.map((r, i) => card(r, i, true)).join(""));
        observeReveals(grid);
        shown += PAGE;
        $("#more").hidden = shown >= (list ? list.length : TOTAL);
      }
    } catch {
      fail();
    }
    busy = false;
  }

  /* Sliding segmented kind pill */
  const kindsEl = $("#kinds");
  const kindPill = $("#kindPill");
  kindsEl.innerHTML = KINDS.map((k, i) => `<button type="button" data-k="${i}" aria-pressed="${!i}">${k[0]}</button>`).join("");

  const positionKindPill = () => {
    const active = kindsEl.querySelector('[aria-pressed="true"]');
    if (!active) return;
    kindPill.style.width = active.offsetWidth + "px";
    kindPill.style.transform = `translateX(${active.offsetLeft + 3}px)`;
  };
  requestAnimationFrame(positionKindPill);
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(positionKindPill).observe($("#kindsWrap"));
  }

  $("#genre").innerHTML = '<option value="">All genres</option>' + G.map(g => `<option>${g}</option>`).join("");

  /* ==========================================================================
     SLIDE-OVER DETAIL DRAWER & OPTIONAL GATE
     ========================================================================== */
  const gate = $("#gateBox");
  const sheet = $("#sheet");
  const ban = r => D.ban[r.z][r[ID]];

  const need = (f, art) => {
    if (Gate.open) return f();
    $("#gart").style.backgroundImage = `url("${art || D.hero[on].img}")`;
    Gate.need(f);
    if (!gate.open) {
      gate.showModal();
      gate.focus();
    }
  };

  let closingSheet = false;
  const closeSheet = () => {
    if (!sheet.open || closingSheet) return;
    if (calm) {
      sheet.close();
      return;
    }
    closingSheet = true;
    sheet.classList.add("closing");
    setTimeout(() => {
      sheet.classList.remove("closing");
      closingSheet = false;
      if (sheet.open) sheet.close();
    }, 260);
  };

  sheet.addEventListener("cancel", e => {
    e.preventDefault();
    closeSheet();
  });

  let activeDetailRow = null;
  function detail(r) {
    activeDetailRow = r;
    const m = M[r.z];
    const gs = m.genres.filter((_, i) => r[GN] & (1 << i));
    const L = (r[LK] || []).slice().sort((a, b) => m.free[b[0]] - m.free[a[0]]);
    const b = ban(r);
    const key = sk(r);
    const isSaved = !!saved[key];
    const fb = fallbackCover(r, 480);

    const stats = [
      TYPES[r.z][r[TY]],
      r[YR] ? String(r[YR]) : "",
      ["", "Ongoing", "Completed"][r[ST]],
    ].filter(Boolean);

    $("#sheetIn").innerHTML = `
      ${b ? `<div class="sart" style="background-image:url(&quot;${esc(b)}&quot;)"></div>` : ""}
      <div class="sbody">
        <div class="shead">
          <div class="scover-shell">
            <img src="${esc(cover(r, 480))}"${fb ? ` data-fb="${esc(fb)}"` : ""} alt="Cover of ${esc(r[T])}">
          </div>
          <div class="shead-info">
            <h2 tabindex="-1">${esc(r[T])}</h2>
            <div class="stat-row">
              ${stats.map(s => `<span class="stat-chip">${esc(s)}</span>`).join("")}
              ${r[SC] ? `<span class="stat-chip score">★ ${(r[SC] / 10).toFixed(1)}</span>` : ""}
            </div>
            <div class="drawer-actions">
              <button type="button" class="pill-btn" data-drawer-save data-skey="${esc(key)}" aria-pressed="${isSaved}">
                <svg class="ico" viewBox="0 0 24 24"><path d="M6.5 4h11v16.5L12 16.4l-5.5 4.1z"/></svg>
                <span data-slabel>${isSaved ? "Saved" : "Save title"}</span>
              </button>
            </div>
          </div>
        </div>

        ${gs.length ? `<div class="genre-row">${gs.map(g => `<span class="genre-tag">${esc(g)}</span>`).join("")}</div>` : ""}

        <p class="section-label">${
          L.length ? (r.z ? "Stream on official platforms" : "Read on official platforms") : "Official platforms"
        }</p>

        ${
          L.length
            ? `<div class="links">${L.map(
                ([i, u]) => `<a ${m.free[i] ? 'class="free"' : ""} href="${esc(u)}" target="_blank" rel="noopener">
                  <span class="link-left">
                    <span>${esc(SITE[m.sites[i]] || m.sites[i])}</span>
                    ${m.free[i] ? `<span class="free-tag">${FREEW[r.z]}</span>` : ""}
                  </span>
                  <svg class="ico link-arrow" viewBox="0 0 24 24"><path d="M7 17 17 7M9 7h8v8"/></svg>
                </a>`
              ).join("")}</div>`
            : `<p style="color:var(--ink-2);font-size:14px">No verified English official platform link indexed yet.</p>`
        }

        ${
          home(r)
            ? `<a class="src" href="${esc(home(r))}" target="_blank" rel="noopener">
                <span>View source metadata</span>
                <svg class="ico" viewBox="0 0 24 24" style="width:14px;height:14px"><path d="M7 17 17 7M9 7h8v8"/></svg>
              </a>`
            : ""
        }
      </div>`;

    sheet.classList.remove("closing");
    if (!sheet.open) sheet.showModal();
    $("#sheetIn").scrollTop = 0;
  }

  /* ==========================================================================
     GLOBAL INTERACTIONS & POINTER SPOTLIGHT
     ========================================================================== */
  document.addEventListener("pointermove", e => {
    const c = e.target.closest?.(".card");
    if (!c) return;
    const rect = c.getBoundingClientRect();
    c.style.setProperty("--mx", e.clientX - rect.left + "px");
    c.style.setProperty("--my", e.clientY - rect.top + "px");
  });

  document.addEventListener("click", e => {
    const t = e.target;
    const o = t.closest("[data-i]");
    const s = t.closest("[data-s]");
    const ds = t.closest("[data-drawer-save]");
    const g = t.closest("[data-go]");
    const k = t.closest("[data-k]");

    if (o) {
      const r = reg[o.dataset.i];
      FX.burst(e.clientX, e.clientY, 1.2);
      FX.slash(e.clientX, e.clientY, -0.42, 1.15);
      FX.impact("normal");
      FX.shake(false);
      return need(() => detail(r), ban(r));
    }
    if (s) {
      const r = reg[s.dataset.s];
      FX.burst(e.clientX, e.clientY, 0.9);
      toggleSave(r, s);
      return;
    }
    if (ds && activeDetailRow) {
      FX.burst(e.clientX, e.clientY, 0.9);
      toggleSave(activeDetailRow, ds);
      return;
    }
    if (g) {
      FX.burst(e.clientX, e.clientY, 0.65);
      const tr = g.closest(".rail").querySelector(".track");
      tr.scrollBy({ left: g.dataset.go * tr.clientWidth * 0.82, behavior: calm ? "auto" : "smooth" });
      return;
    }
    if (t.closest("[data-close]") || t === sheet) {
      closeSheet();
      return;
    }
    if (t.closest("[data-random]")) {
      FX.burst(e.clientX, e.clientY, 1.55);
      FX.slash(e.clientX, e.clientY, -0.5, 1.4);
      FX.impact("heavy");
      FX.shake(true);
      return need(async () => {
        try {
          const p = (await shard(Math.random() < 0.5 ? 0 : 1, 0)).filter(r => r[LK]);
          detail(p[(Math.random() * p.length) | 0]);
        } catch {
          fail();
        }
      });
    }
    if (k) {
      FX.burst(e.clientX, e.clientY, 0.85);
      FX.slash(e.clientX, e.clientY, -0.25, 0.75);
      st.kind = +k.dataset.k;
      kindsEl.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b === k)));
      positionKindPill();
      apply();
    }
  });

  $("#genre").onchange = e => {
    st.genre = e.target.value;
    apply();
  };
  $("#status").onchange = e => {
    st.status = +e.target.value;
    apply();
  };
  $("#sort").onchange = e => {
    st.sort = e.target.value;
    apply();
  };
  $("#off").onclick = e => {
    st.off = !st.off;
    e.currentTarget.setAttribute("aria-pressed", String(st.off));
    apply();
  };
  $("#mine").onclick = e => {
    st.mine = !st.mine;
    e.currentTarget.setAttribute("aria-pressed", String(st.mine));
    scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" });
    apply();
  };

  const qInput = $("#q");
  const clearBtn = $("#clearQ");
  let qt;
  const runSearch = val => {
    clearBtn.hidden = !val;
    clearTimeout(qt);
    qt = setTimeout(() => {
      st.q = val.trim();
      scrollTo({ top: 0, behavior: calm ? "auto" : "smooth" });
      apply();
    }, 180);
  };
  qInput.oninput = e => runSearch(e.target.value);
  clearBtn.onclick = () => {
    qInput.value = "";
    runSearch("");
    qInput.focus();
  };

  /* Keyboard shortcuts: '/' focuses search, 'Escape' clears active search */
  document.addEventListener("keydown", e => {
    if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const tag = document.activeElement?.tagName;
      if (tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") {
        e.preventDefault();
        qInput.focus();
      }
    } else if (e.key === "Escape" && document.activeElement === qInput && qInput.value) {
      qInput.value = "";
      runSearch("");
    }
  });

  $("#more").onclick = () => need(more);
  new IntersectionObserver(
    e => {
      if (e[0].isIntersecting && Gate.open && !$("#more").hidden) more();
    },
    { rootMargin: "900px" }
  ).observe($("#more"));

  gate.oncancel = e => {
    if (!Gate.open) e.preventDefault();
  };
  gate.onclose = () => {
    if (!Gate.open) gate.showModal();
  };

  Gate.init({
    el: "#gate",
    posts: ["forhanix"],
    key: "koma.gate",
    follow: "forhanix",
    what: "Koma",
    required: false,
    onopen() {
      if (gate.open) gate.close();
    },
  });
  if (!Gate.open) need(() => {});
  apply();

  /* Resilient cover image fallback */
  document.addEventListener(
    "error",
    e => {
      const img = e.target;
      if (img.tagName !== "IMG") return;
      const fb = img.dataset.fb;
      if (fb && !img.dataset.tried) {
        img.dataset.tried = "1";
        img.src = fb;
        return;
      }
      img.style.visibility = "hidden";
      const pic = img.closest(".pic");
      if (pic) pic.classList.add("fallback");
    },
    true
  );
})();
