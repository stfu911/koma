/* ==========================================================================
   KOMA — HD Background Video & Soothing Ambient Audio Engine
   - Fast start: poster paints at 0ms, muted autoplay begins on first chunk
   - Soothing ceiling: hard-capped at 26% gain (default ~14% warm ambient)
   - Smooth 1.3s fade-in on first user gesture + gentle peak compression
   - Automatic duck/fade when tab is hidden
   ========================================================================== */

(() => {
  const video = document.getElementById("bgVideo");
  const dock = document.getElementById("soundDock");
  const toggleBtn = document.getElementById("soundToggle");
  const slider = document.getElementById("soundSlider");
  const statusEl = document.getElementById("soundStatus");
  if (!video || !dock || !toggleBtn || !slider) return;

  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const STORAGE_KEY = "koma.ambient";
  const CEILING = 0.26; /* Hard ceiling: always soothing, never loud/annoying */
  const DEFAULT_SLIDER = 55; /* 55% of ceiling => ~0.143 gentle ambient volume */

  let state = { muted: false, slider: DEFAULT_SLIDER };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (saved && typeof saved === "object") {
      state.muted = Boolean(saved.muted);
      if (Number.isFinite(saved.slider)) {
        state.slider = Math.max(0, Math.min(100, saved.slider));
      }
    }
  } catch {}

  const saveState = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
  };

  /* Smooth perceptual curve mapped strictly inside [0, CEILING] */
  const targetGain = () => {
    if (state.muted || state.slider <= 0) return 0;
    const norm = state.slider / 100;
    return Math.pow(norm, 1.35) * CEILING;
  };

  /* Optional Web Audio warmth + gentle peak limiter so AMV choruses stay soothing */
  let audioCtx = null;
  let gainNode = null;
  let audioWired = false;

  const wireWarmAudio = () => {
    if (audioWired) {
      if (audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = new AC();
      const src = audioCtx.createMediaElementSource(video);

      const hiShelf = audioCtx.createBiquadFilter();
      hiShelf.type = "highshelf";
      hiShelf.frequency.value = 6800;
      hiShelf.gain.value = -3.5; /* Soften harsh treble */

      const comp = audioCtx.createDynamicsCompressor();
      comp.threshold.value = -24;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.015;
      comp.release.value = 0.28;

      gainNode = audioCtx.createGain();
      gainNode.gain.value = 0;

      src.connect(hiShelf);
      hiShelf.connect(comp);
      comp.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      video.volume = 1;
      audioWired = true;
    } catch {
      audioWired = false;
    }
  };

  let rampRaf = 0;
  const setOutputGain = val => {
    const clamped = Math.max(0, Math.min(CEILING, val));
    if (audioWired && gainNode && audioCtx) {
      gainNode.gain.setTargetAtTime(clamped, audioCtx.currentTime, 0.04);
    } else {
      video.volume = clamped;
    }
  };

  const getCurrentGain = () => {
    if (audioWired && gainNode) return gainNode.gain.value;
    return video.muted ? 0 : video.volume;
  };

  const fadeTo = (toVal, ms = 1200, onDone) => {
    cancelAnimationFrame(rampRaf);
    const fromVal = getCurrentGain();
    const start = performance.now();
    const step = now => {
      const t = Math.min(1, (now - start) / Math.max(1, ms));
      const eased = 1 - Math.pow(1 - t, 3);
      setOutputGain(fromVal + (toVal - fromVal) * eased);
      if (t < 1) {
        rampRaf = requestAnimationFrame(step);
      } else if (onDone) {
        onDone();
      }
    };
    rampRaf = requestAnimationFrame(step);
  };

  let unlocked = false;

  const updateUI = () => {
    slider.value = String(state.slider);
    const active = unlocked && !state.muted && state.slider > 0;
    dock.classList.toggle("active", active);
    dock.classList.toggle("waiting", !unlocked && !state.muted);
    toggleBtn.setAttribute("aria-pressed", String(active));
    toggleBtn.setAttribute("aria-label", active ? "Mute ambient audio" : "Enable ambient audio");
    if (statusEl) {
      if (active) statusEl.textContent = "Ambient";
      else if (state.muted || state.slider === 0) statusEl.textContent = "Muted";
      else statusEl.textContent = "Sound";
    }
  };

  const ensurePlaying = () => {
    if (video.paused) {
      video.play().catch(() => {});
    }
  };

  const unlockAndFadeIn = (forceUnmute = false) => {
    if (forceUnmute) {
      state.muted = false;
      if (state.slider === 0) state.slider = DEFAULT_SLIDER;
      saveState();
    }
    if (state.muted || state.slider <= 0) {
      unlocked = true;
      updateUI();
      return;
    }
    unlocked = true;
    wireWarmAudio();
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    video.muted = false;
    setOutputGain(0);
    ensurePlaying();
    fadeTo(targetGain(), 1300);
    updateUI();
  };

  /* Instant visual startup */
  video.muted = true;
  video.volume = 0;
  video.addEventListener("loadeddata", () => video.classList.add("ready"), { once: true });
  video.addEventListener("playing", () => video.classList.add("ready"), { once: true });

  if (!calm) {
    ensurePlaying();
  } else {
    video.pause();
  }

  /* Gentle auto-fade-in on first user gesture anywhere (respects browser autoplay policy) */
  const onFirstGesture = e => {
    if (e.target && e.target.closest && e.target.closest("#soundDock")) return;
    cleanupGesture();
    if (!state.muted && !calm) unlockAndFadeIn(false);
  };
  const cleanupGesture = () => {
    window.removeEventListener("pointerdown", onFirstGesture, true);
    window.removeEventListener("keydown", onFirstGesture, true);
  };
  if (!state.muted && !calm) {
    window.addEventListener("pointerdown", onFirstGesture, { capture: true, passive: true });
    window.addEventListener("keydown", onFirstGesture, { capture: true, passive: true });
  }

  /* Explicit mute/unmute button */
  toggleBtn.addEventListener("click", () => {
    cleanupGesture();
    const isPlayingSound = unlocked && !state.muted && state.slider > 0;
    if (isPlayingSound) {
      state.muted = true;
      saveState();
      fadeTo(0, 320, () => {
        video.muted = true;
      });
      updateUI();
    } else {
      unlockAndFadeIn(true);
    }
  });

  /* Soothing-zone volume slider */
  slider.addEventListener("input", e => {
    cleanupGesture();
    const v = Number(e.target.value);
    state.slider = Math.max(0, Math.min(100, v));
    state.muted = state.slider === 0;
    saveState();
    if (state.muted) {
      fadeTo(0, 180, () => {
        video.muted = true;
      });
    } else {
      if (!unlocked || video.muted) {
        unlocked = true;
        wireWarmAudio();
        if (audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
        video.muted = false;
        ensurePlaying();
      }
      fadeTo(targetGain(), 120);
    }
    updateUI();
  });

  /* Softly duck audio when user switches tabs */
  document.addEventListener("visibilitychange", () => {
    if (!unlocked || state.muted || state.slider <= 0) return;
    if (document.hidden) {
      fadeTo(0, 350);
    } else {
      ensurePlaying();
      fadeTo(targetGain(), 900);
    }
  });

  updateUI();
})();
