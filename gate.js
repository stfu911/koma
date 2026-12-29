/* Optional 2-step access gate (paste post link -> follow -> 5s -> unlock). */
window.Gate = (() => {
  const WAIT = 5000;
  let C, box, timer, after = null;
  const store = {
    get(k) {
      try {
        return localStorage.getItem(k);
      } catch {
        return null;
      }
    },
    set(k, v) {
      try {
        localStorage.setItem(k, v);
      } catch {}
    },
  };
  let step = 1;
  let left = 0;
  let opened = false;

  function parse(raw) {
    raw = (raw || "").trim();
    if (!raw) return "Paste the link to the post first.";
    raw = (raw.match(/(?:https?:\/\/)?(?:[a-z]+\.)?(?:x|twitter)\.com\/\S+/i) || [raw])[0];
    let u;
    try {
      u = new URL(/^https?:\/\//i.test(raw) ? raw : "https://" + raw);
    } catch {
      return "That is not a valid link. Copy it from the post on X.";
    }
    if (!/^((www|mobile|m)\.)?(x|twitter)\.com$/i.test(u.hostname)) return "Use a link from x.com.";
    const m = u.pathname.match(/^\/([a-z0-9_]{1,15})(?:\/web)?\/status(?:es)?\/(\d{15,20})(?:\/.*)?$/i);
    if (!m) return "Open the post on X, tap Share, then Copy link.";
    const who = m[1].toLowerCase();
    if (who !== "i" && !C.posts.some(p => p.toLowerCase() === who)) {
      return "This link is from another account. Use the " + (C.label || "@" + C.posts[0]) + " post.";
    }
    return "";
  }

  function draw(msg) {
    if (!box) return;
    const bars = [1, 2].map(i => `<i class="${i <= step ? "on" : ""}"></i>`).join("");
    if (step === 1) {
      box.innerHTML = `<div class="g-top"><span>STEP 01 / 02</span><b>${bars}</b></div>
        <h2>Paste the post link</h2>
        <p>On the <strong>${C.label || "@" + C.posts[0]}</strong> post you came from, tap Share, then Copy link.</p>
        <form novalidate>
          <div class="g-in">
            <input aria-label="Post link" inputmode="url" autocomplete="off" spellcheck="false" maxlength="400" placeholder="x.com/${C.posts[0]}/status/…">
            <button type="button" class="g-paste">Paste</button>
          </div>
          <button class="g-go">Continue</button>
        </form>
        <p class="g-msg" role="status"></p>`;
    } else {
      box.innerHTML = `<div class="g-top"><span>STEP 02 / 02</span><b>${bars}</b></div>
        <h2>Follow @${C.follow}</h2>
        <p>Tap follow on X and return to this tab. ${C.what} unlocks automatically after 5 seconds.</p>
        <a class="g-go" target="_blank" rel="noopener" href="https://x.com/intent/follow?screen_name=${C.follow}">Follow @${C.follow} on X</a>
        <p class="g-msg" role="status"></p>
        <button type="button" class="g-back">Back</button>`;
    }

    const say = t => (box.querySelector(".g-msg").textContent = t);
    if (msg) say(msg);

    if (step === 1) {
      const inp = box.querySelector("input");
      const next = () => {
        const e = parse(inp.value);
        if (e) {
          say(e);
          inp.setAttribute("aria-invalid", "true");
          inp.focus();
          return;
        }
        step = 2;
        store.set(C.key, "2");
        draw();
        box.querySelector("a").focus({ preventScroll: true });
      };
      box.querySelector("form").onsubmit = e => {
        e.preventDefault();
        next();
      };
      box.querySelector(".g-paste").onclick = async () => {
        try {
          inp.value = (await navigator.clipboard.readText()).trim();
          next();
        } catch {
          say("Hold the field and choose Paste.");
          inp.focus();
        }
      };
    } else {
      box.querySelector("a").onclick = () => {
        left = Date.now() + WAIT;
        tick();
      };
      box.querySelector(".g-back").onclick = () => {
        clearTimeout(timer);
        step = 1;
        store.set(C.key, "1");
        draw();
      };
    }
  }

  function tick() {
    clearTimeout(timer);
    const s = Math.ceil((left - Date.now()) / 1000);
    if (s > 0) {
      const m = box.querySelector(".g-msg");
      if (m) m.textContent = "Unlocking in " + s + "…";
      timer = setTimeout(tick, 200);
    } else {
      open();
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && left && !opened) tick();
  });

  function open() {
    if (opened) return;
    opened = true;
    clearTimeout(timer);
    store.set(C.key, "open");
    C.onopen && C.onopen();
    if (after) {
      const f = after;
      after = null;
      f();
    }
  }

  return {
    init(c) {
      C = c;
      box = document.querySelector(c.el);
      const forceGate = /[?&]gate\b/.test(location.search);
      if (forceGate) {
        store.set(c.key, "1");
        history.replaceState(null, "", location.pathname);
      }
      const s = store.get(c.key);
      if (s === "open" || (c.required === false && !forceGate)) {
        opened = true;
        C.onopen && C.onopen(true);
        return;
      }
      if (s === "2") step = 2;
      draw();
    },
    get open() {
      return opened;
    },
    need(f) {
      if (opened) f();
      else after = f;
    },
    parse,
  };
})();
