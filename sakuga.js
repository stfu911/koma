/* ==========================================================================
   KOMA — Sakuga VFX Engine (Always-On Anime Impact Layer)
   Yutapon debris cubes, impact rays, shockwave rings, diagonal slash bursts,
   impact frames, micro camera recoil, and fast-flick anime smear ribbon.
   Zero idle RAF overhead; respects prefers-reduced-motion.
   ========================================================================== */

window.Sakuga = (() => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const canvas = document.getElementById("sakugaFx");
  const impactEl = document.getElementById("impactFrame");
  const mainEl = document.getElementById("main");
  const stageLines = document.getElementById("stageSpeedlines");

  if (!canvas || calm) {
    return {
      burst() {},
      slash() {},
      impact() {},
      shake() {},
      stageFlash() {},
    };
  }

  const ctx = canvas.getContext("2d", { alpha: true });
  let W = 0;
  let H = 0;
  let dpr = 1;

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener("resize", resize, { passive: true });

  const COLORS = ["#F4F2EE", "#E8452C", "#111318", "#FF6B52"];
  const cubes = [];
  const rays = [];
  const rings = [];
  const slashes = [];
  const trail = [];

  let raf = 0;
  let lastT = 0;

  const ensureLoop = () => {
    if (!raf) {
      lastT = performance.now();
      raf = requestAnimationFrame(tick);
    }
  };

  /* Spawn Yutapon impact cubes + tapered anime rays + shockwave ring */
  function burst(x, y, power = 1) {
    const cx = Number.isFinite(x) ? x : W * 0.5;
    const cy = Number.isFinite(y) ? y : H * 0.45;

    /* Shockwave ring */
    rings.push({
      x: cx,
      y: cy,
      r: 6,
      maxR: (54 + Math.random() * 28) * power,
      life: 0,
      dur: 240 + 60 * power,
      color: power > 1.1 ? "#E8452C" : "#F4F2EE",
      width: 2.6 * power,
    });

    /* Sharp tapered anime impact rays */
    const rayCount = Math.round((7 + Math.random() * 5) * power);
    for (let i = 0; i < rayCount; i++) {
      const a = (Math.PI * 2 * i) / rayCount + (Math.random() - 0.5) * 0.38;
      rays.push({
        x: cx,
        y: cy,
        angle: a,
        dist: 10 + Math.random() * 14,
        len: (28 + Math.random() * 44) * power,
        speed: (320 + Math.random() * 340) * power,
        thick: (2.2 + Math.random() * 2.4) * Math.min(power, 1.3),
        color: i % 3 === 0 ? "#E8452C" : "#F4F2EE",
        life: 0,
        dur: 170 + Math.random() * 110,
      });
    }

    /* Angular Yutapon debris cubes */
    const cubeCount = Math.round((8 + Math.random() * 5) * power);
    for (let i = 0; i < cubeCount; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = (180 + Math.random() * 420) * power;
      const size = (4.5 + Math.random() * 7.5) * Math.min(power, 1.35);
      const col = COLORS[i % COLORS.length];
      cubes.push({
        x: cx,
        y: cy,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 45 * power,
        size,
        aspect: 0.55 + Math.random() * 0.9,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 18,
        color: col,
        stroke: col === "#111318" ? "#F4F2EE" : "#0B0C0E",
        life: 0,
        dur: 340 + Math.random() * 240,
      });
    }

    ensureLoop();
  }

  /* Razor katana slash line across point */
  function slash(x, y, angle = -0.42, scale = 1) {
    const cx = Number.isFinite(x) ? x : W * 0.5;
    const cy = Number.isFinite(y) ? y : H * 0.5;
    slashes.push({
      x: cx,
      y: cy,
      angle: angle + (Math.random() - 0.5) * 0.22,
      len: (130 + Math.random() * 90) * scale,
      thick: 5.5 * scale,
      life: 0,
      dur: 210,
    });
    ensureLoop();
  }

  /* 2-frame B&W + Vermilion anime impact frame */
  let impactTimer = 0;
  function impact(intensity = "normal") {
    if (!impactEl) return;
    clearTimeout(impactTimer);
    impactEl.classList.remove("hit", "heavy");
    void impactEl.offsetWidth;
    impactEl.classList.add("hit");
    if (intensity === "heavy") impactEl.classList.add("heavy");
    impactTimer = setTimeout(() => {
      impactEl.classList.remove("hit", "heavy");
    }, 180);
  }

  /* Snappy anime micro camera shake */
  let shakeTimer = 0;
  function shake(heavy = false) {
    if (!mainEl) return;
    clearTimeout(shakeTimer);
    mainEl.classList.remove("sakuga-shake", "sakuga-shake-heavy");
    void mainEl.offsetWidth;
    mainEl.classList.add(heavy ? "sakuga-shake-heavy" : "sakuga-shake");
    shakeTimer = setTimeout(() => {
      mainEl.classList.remove("sakuga-shake", "sakuga-shake-heavy");
    }, 220);
  }

  /* Radial focus speedlines flash on Cinema Stage */
  let stageTimer = 0;
  function stageFlash() {
    if (!stageLines) return;
    clearTimeout(stageTimer);
    stageLines.classList.remove("flash");
    void stageLines.offsetWidth;
    stageLines.classList.add("flash");
    stageTimer = setTimeout(() => stageLines.classList.remove("flash"), 360);
  }

  /* Fast-flick katana ink smear trail on pointer movement */
  let prevX = null;
  let prevY = null;
  let prevT = 0;
  document.addEventListener(
    "pointermove",
    e => {
      if (e.pointerType !== "mouse") return;
      const now = performance.now();
      const x = e.clientX;
      const y = e.clientY;
      if (prevX !== null) {
        const dx = x - prevX;
        const dy = y - prevY;
        const dt = Math.max(now - prevT, 4);
        const dist = Math.hypot(dx, dy);
        const speed = dist / dt;
        if (speed > 0.72 && dist > 6) {
          trail.push({
            x,
            y,
            px: prevX,
            py: prevY,
            w: Math.min(4.8, 1.4 + speed * 1.4),
            life: 0,
            dur: 155,
          });
          if (trail.length > 26) trail.shift();
          ensureLoop();
        }
      }
      prevX = x;
      prevY = y;
      prevT = now;
    },
    { passive: true }
  );

  function tick(now) {
    const dt = Math.min((now - lastT) / 1000, 0.05);
    const dtMs = dt * 1000;
    lastT = now;

    ctx.clearRect(0, 0, W, H);

    /* 1. Fast-flick ink smear ribbon */
    for (let i = trail.length - 1; i >= 0; i--) {
      const p = trail[i];
      p.life += dtMs;
      if (p.life >= p.dur) {
        trail.splice(i, 1);
        continue;
      }
      const k = 1 - p.life / p.dur;
      ctx.save();
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(p.px, p.py);
      ctx.lineTo(p.x, p.y);
      ctx.strokeStyle = `rgba(232, 69, 44, ${(k * 0.75).toFixed(3)})`;
      ctx.lineWidth = p.w * k * 1.85;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(p.px, p.py);
      ctx.lineTo(p.x, p.y);
      ctx.strokeStyle = `rgba(244, 242, 238, ${(k * 0.92).toFixed(3)})`;
      ctx.lineWidth = Math.max(0.8, p.w * k * 0.7);
      ctx.stroke();
      ctx.restore();
    }

    /* 2. Shockwave rings */
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.life += dtMs;
      if (r.life >= r.dur) {
        rings.splice(i, 1);
        continue;
      }
      const t = r.life / r.dur;
      const ease = 1 - Math.pow(1 - t, 4);
      const rad = r.r + (r.maxR - r.r) * ease;
      ctx.save();
      ctx.globalAlpha = (1 - t) * 0.9;
      ctx.beginPath();
      ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
      ctx.strokeStyle = r.color;
      ctx.lineWidth = Math.max(0.6, r.width * (1 - t));
      ctx.stroke();
      ctx.restore();
    }

    /* 3. Katana diagonal slashes */
    for (let i = slashes.length - 1; i >= 0; i--) {
      const s = slashes[i];
      s.life += dtMs;
      if (s.life >= s.dur) {
        slashes.splice(i, 1);
        continue;
      }
      const t = s.life / s.dur;
      const grow = Math.min(1, t * 4.5);
      const fade = 1 - t;
      const half = s.len * 0.5 * grow;
      const w = Math.max(0.5, s.thick * fade);

      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);

      /* Vermilion outer flare */
      ctx.fillStyle = `rgba(232, 69, 44, ${(fade * 0.9).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(-half * 1.08, 0);
      ctx.lineTo(0, -w * 1.45);
      ctx.lineTo(half * 1.08, 0);
      ctx.lineTo(0, w * 1.45);
      ctx.closePath();
      ctx.fill();

      /* Stark white impact core */
      ctx.fillStyle = `rgba(244, 242, 238, ${fade.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(-half, 0);
      ctx.lineTo(0, -w * 0.65);
      ctx.lineTo(half, 0);
      ctx.lineTo(0, w * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    /* 4. Tapered impact rays */
    for (let i = rays.length - 1; i >= 0; i--) {
      const r = rays[i];
      r.life += dtMs;
      if (r.life >= r.dur) {
        rays.splice(i, 1);
        continue;
      }
      const t = r.life / r.dur;
      const d = r.dist + r.speed * dt * (1 - t * 0.7);
      r.dist = d;
      const len = r.len * (1 - t * 0.85);
      const thick = r.thick * (1 - t);

      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.rotate(r.angle);
      ctx.globalAlpha = 1 - t * t;
      ctx.fillStyle = r.color;
      ctx.beginPath();
      ctx.moveTo(d, -thick * 0.5);
      ctx.lineTo(d + len, 0);
      ctx.lineTo(d, thick * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    /* 5. Yutapon angular debris cubes */
    for (let i = cubes.length - 1; i >= 0; i--) {
      const c = cubes[i];
      c.life += dtMs;
      if (c.life >= c.dur) {
        cubes.splice(i, 1);
        continue;
      }
      const t = c.life / c.dur;
      const drag = Math.pow(0.08, dt);
      c.vx *= drag;
      c.vy = c.vy * drag + 520 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.vrot * dt;

      const sc = Math.max(0.05, 1 - Math.pow(t, 1.8));
      const w = c.size * sc;
      const h = c.size * c.aspect * sc;

      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.globalAlpha = t > 0.7 ? (1 - t) / 0.3 : 1;
      ctx.fillStyle = c.color;
      ctx.strokeStyle = c.stroke;
      ctx.lineWidth = 1.25;
      ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
      ctx.strokeRect(-w * 0.5, -h * 0.5, w, h);
      ctx.restore();
    }

    if (cubes.length || rays.length || rings.length || slashes.length || trail.length) {
      raf = requestAnimationFrame(tick);
    } else {
      raf = 0;
    }
  }

  return { burst, slash, impact, shake, stageFlash };
})();
