/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

(() => {
  "use strict";

  const $ = (id) => document.getElementById(`ct-${id}`);
  const MAX = (99 * 3600 + 59 * 60 + 59) * 1000;
  const Audio = window.AudioContext || window.webkitAudioContext;
  const parts = ["hours", "minutes", "seconds"];
  const digits = [...$("digits").querySelectorAll("span")];

  let state = "ready";
  let total = 300000;
  let elapsed = 0;
  let started = 0;
  let ticker = null;
  let lastText = "";

  let audio = null;
  let activeSound = null;
  let previewPending = false;
  let soundRevision = 0;

  const countingDown = () => $("mode").value === "down";

  // ========================================
  // TIMING AND VALIDATION
  // ========================================

  function status(message, error = false) {
    $("status").textContent = message;
    $("status").dataset.error = String(error);
  }

  function duration() {
    const values = parts.map((id) => {
      const raw = $(id).value.trim();
      const n = Number(raw);
      const limit = id === "hours" ? 99 : 59;

      if (!/^\d+$/.test(raw) || n > limit) {
        throw new Error(`Enter whole ${id} from 0 to ${limit}.`);
      }

      return n;
    });

    const ms = (values[0] * 3600 + values[1] * 60 + values[2]) * 1000;

    if (!ms) {
      throw new Error("Set a countdown longer than zero.");
    }

    return ms;
  }

  function measured() {
    return (
      elapsed +
      (state === "running" ? Math.max(0, performance.now() - started) : 0)
    );
  }

  function format(seconds) {
    return [
      Math.floor(seconds / 3600),
      Math.floor(seconds / 60) % 60,
      seconds % 60,
    ]
      .map((n) => String(n).padStart(2, "0"))
      .join(":");
  }

  // ========================================
  // RENDER CLOCK STYLES
  // ========================================

  function render() {
    const used = Math.min(total, measured());
    const remaining = Math.max(0, total - used);
    const down = countingDown();

    const seconds = down
      ? Math.ceil(remaining / 1000)
      : Math.floor(used / 1000);

    const text = format(seconds);

    if (text !== lastText) {
      const chars = text.replace(/:/g, "");

      digits.forEach((digit, i) => {
        digit.textContent = chars[i];
      });

      $("accessible-time").textContent = text;

      lastText = text;
    }

    $("face").dataset.state = state;

    $("progress").value = used / total;

    $("hand").setAttribute(
      "transform",
      `rotate(${(seconds % 60) * 6} 120 120)`,
    );

    $("ring").setAttribute(
      "stroke-dasharray",
      `${down ? (remaining / total) * 100 : ((seconds % 60) / 60) * 100} 100`,
    );

    $("finished").hidden = state !== "finished";

    $("finished").textContent = down
      ? "Time is up!"
      : "Stopwatch limit reached";
  }

  // ========================================
  // INTERFACE CONTROLS
  // ========================================

  function controls() {
    const locked = state === "running" || state === "paused";

    $("mode").disabled = locked;
    $("duration").disabled = locked;

    $("duration").hidden =
      $("chime-wrap").hidden =
      $("progress").hidden =
        !countingDown();

    $("direction").textContent = countingDown()
      ? "Time remaining"
      : "Elapsed time";

    $("dial-note").textContent = countingDown()
      ? "Hand: seconds remaining within the current minute. Outer ring: fraction of total time remaining."
      : "Hand and outer ring: seconds elapsed within the current minute.";

    $("start").disabled = state === "running";

    $("start").textContent =
      state === "paused"
        ? "Resume"
        : state === "finished"
          ? "Start again"
          : "Start";

    $("pause").disabled = state !== "running";
  }

  // ========================================
  // SOUND SETTINGS AND VOLUME
  // ========================================

  function volume() {
    // 100% on the slider corresponds to
    // 0.5 peak digital amplitude.

    return Math.max(0, Math.min(100, Number($("volume").value) || 0)) / 200;
  }

  function wantsSound() {
    return countingDown() && $("chime").checked && volume() > 0;
  }

  function soundStatus(message) {
    $("sound-status").textContent = message;
  }

  function soundControls() {
    const enabled = !!Audio && $("chime").checked && countingDown();

    const busy = !!activeSound || previewPending;

    $("volume-label").textContent = `${$("volume").value}%`;

    $("chime").disabled = !Audio;

    $("sound").disabled = $("volume").disabled = !enabled;

    $("preview-sound").disabled = !enabled || (!busy && volume() === 0);

    $("preview-text").textContent = busy ? "Stop sound" : "Test sound";

    $("stop-sound").hidden = !busy;
  }

  // ========================================
  // STOP SOUND
  // ========================================

  function stopSound(message) {
    ++soundRevision;

    previewPending = false;

    const previous = activeSound;

    activeSound = null;

    if (previous) {
      try {
        previous.master.disconnect();
      } catch {}

      previous.oscillators.forEach((osc) => {
        try {
          osc.stop();
        } catch {}
      });
    }

    soundControls();

    if (message) {
      soundStatus(message);
    }
  }

  function closeAudio() {
    stopSound();

    const previous = audio;

    audio = null;

    if (previous && previous.state !== "closed") {
      previous.close().catch(() => {});
    }
  }

  // ========================================
  // PREPARE AUDIO CONTEXT
  // ========================================

  function prepareAudio() {
    if (!Audio || !countingDown() || !$("chime").checked) {
      return Promise.resolve(false);
    }

    try {
      if (!audio || audio.state === "closed") {
        audio = new Audio();
      }

      const ctx = audio;

      return ctx
        .resume()
        .then(() => audio === ctx && ctx.state === "running")
        .catch(() => false);
    } catch {
      return Promise.resolve(false);
    }
  }

  // ========================================
  // BUILT-IN CHIME AND ELECTRONIC ALARM
  // ========================================

  function playSound() {
    stopSound();

    if (!wantsSound() || audio?.state !== "running") {
      return false;
    }

    const ctx = audio;

    try {
      const master = ctx.createGain();

      const sound = {
        master,
        oscillators: [],
      };

      activeSound = sound;

      master.gain.value = volume();

      master.connect(ctx.destination);

      const now = ctx.currentTime + 0.025;

      const notes = [];

      if ($("sound").value === "alarm") {
        // Eight alternating electronic beeps.

        for (let i = 0; i < 8; i++) {
          notes.push([i * 0.36, i % 2 ? 988 : 740, 0.25, "triangle"]);
        }
      } else {
        // Three ascending musical notes,
        // repeated three times.

        for (let repeat = 0; repeat < 3; repeat++) {
          [523.25, 659.25, 783.99].forEach((frequency, i) => {
            notes.push([repeat * 1.1 + i * 0.25, frequency, 0.25, "sine"]);
          });
        }
      }

      notes.forEach(([delay, frequency, length, type], index) => {
        const osc = ctx.createOscillator();
        const envelope = ctx.createGain();

        const t = now + delay;

        osc.type = type;
        osc.frequency.value = frequency;

        // Gradual onset and decay reduce
        // unpleasant clicking sounds.

        envelope.gain.setValueAtTime(0, t);

        envelope.gain.linearRampToValueAtTime(1, t + 0.025);

        envelope.gain.setValueAtTime(1, t + length - 0.08);

        envelope.gain.exponentialRampToValueAtTime(0.0001, t + length - 0.005);

        osc.connect(envelope).connect(master);

        sound.oscillators.push(osc);

        osc.onended = () => {
          osc.disconnect();
          envelope.disconnect();

          if (index === notes.length - 1 && activeSound === sound) {
            activeSound = null;

            master.disconnect();

            soundControls();

            soundStatus("Sound finished.");
          }
        };

        osc.start(t);

        osc.stop(t + length);
      });

      soundControls();

      soundStatus("Playing selected sound.");

      return true;
    } catch {
      stopSound("Sound could not be played.");

      return false;
    }
  }

  // ========================================
  // TEST SOUND
  // ========================================

  async function preview() {
    if (activeSound || previewPending) {
      stopSound("Sound stopped.");
      return;
    }

    if (!wantsSound()) return;

    const ticket = ++soundRevision;

    previewPending = true;

    soundControls();

    soundStatus("Preparing sound…");

    const ready = await prepareAudio();

    if (ticket !== soundRevision) return;

    previewPending = false;

    soundControls();

    if (!ready || !playSound()) {
      soundStatus("Sound unavailable. Check your browser and device audio.");
    }
  }

  // ========================================
  // LIVE VOLUME ADJUSTMENT
  // ========================================

  $("volume").addEventListener("input", () => {
    if (activeSound && audio?.state === "running") {
      const gain = activeSound.master.gain;

      gain.cancelScheduledValues(audio.currentTime);

      gain.setTargetAtTime(volume(), audio.currentTime, 0.02);
    }

    soundControls();
  });

  $("sound").addEventListener("change", () => {
    stopSound("Sound selected. Press Test sound to listen.");
  });

  $("chime").addEventListener("change", () => {
    if (!$("chime").checked) {
      stopSound("Completion sound off.");
    } else {
      soundStatus("Completion sound on.");

      if (state === "running") {
        prepareAudio();
      }
    }

    soundControls();
  });

  $("preview-sound").addEventListener("click", preview);

  $("stop-sound").addEventListener("click", () => {
    stopSound("Sound stopped.");
  });

  // ========================================
  // TIMER UPDATE
  // ========================================

  function tick() {
    if (state !== "running") return;

    if (measured() >= total) {
      elapsed = total;

      state = "finished";

      clearInterval(ticker);
      ticker = null;

      controls();

      render();

      if (countingDown()) {
        // Cancel any preview before playing
        // the completion sound.

        const requested = wantsSound();

        stopSound();

        const sounded = requested && playSound();

        if (!requested) {
          soundStatus("Completion sound off or muted.");
        } else if (!sounded) {
          soundStatus(
            "Sound unavailable. Check your browser and device audio.",
          );
        }

        status(
          "Time is up!" +
            (requested && !sounded
              ? " Sound unavailable; visual alert displayed."
              : ""),
        );
      } else {
        status("Maximum stopwatch duration reached.");
      }

      return;
    }

    render();
  }

  // ========================================
  // RESET TIMER
  // ========================================

  function reset() {
    clearInterval(ticker);
    ticker = null;

    closeAudio();

    state = "ready";
    elapsed = 0;

    controls();
    soundControls();

    soundStatus(
      !Audio
        ? "Sound is unavailable in this browser."
        : $("chime").checked
          ? "Test the selected sound before starting."
          : "Completion sound off.",
    );

    try {
      total = countingDown() ? duration() : MAX;

      status(
        countingDown()
          ? "Ready. Press Start to begin the countdown."
          : "Ready. Press Start to measure elapsed time.",
      );
    } catch (error) {
      total = 1;

      $("start").disabled = true;

      status(error.message, true);
    }

    render();

    if ($("start").disabled) {
      digits.forEach((digit) => {
        digit.textContent = "0";
      });

      $("accessible-time").textContent = "Invalid duration";

      lastText = "";

      $("hand").setAttribute("transform", "rotate(0 120 120)");

      $("ring").setAttribute("stroke-dasharray", "0 100");
    }
  }

  // ========================================
  // START AND RESUME
  // ========================================

  function start() {
    if (state === "running") return;

    if (state !== "paused") {
      try {
        total = countingDown() ? duration() : MAX;
      } catch (error) {
        status(error.message, true);
        return;
      }

      elapsed = 0;
    }

    stopSound();

    if (countingDown() && $("chime").checked) {
      soundStatus("Completion sound selected.");

      prepareAudio();
    }

    started = performance.now();

    state = "running";

    controls();

    status(countingDown() ? "Countdown running." : "Stopwatch running.");

    tick();

    if (state === "running") {
      ticker = setInterval(tick, 100);
    }
  }

  // ========================================
  // PAUSE TIMER
  // ========================================

  function pause() {
    if (state !== "running") return;

    tick();

    if (state !== "running") return;

    elapsed = Math.min(total, measured());

    state = "paused";

    clearInterval(ticker);

    ticker = null;

    controls();

    render();

    status("Paused. Press Resume to continue.");
  }

  // ========================================
  // CLOCK STYLE
  // ========================================

  function style() {
    const selected = $("style").value;

    $("face").dataset.style = selected;

    $("dial").hidden = $("dial-note").hidden = selected !== "analogue";
  }

  // ========================================
  // OPTIONAL ACTIVITY LABEL
  // ========================================

  function activity() {
    const text = $("label").value.trim();

    $("activity").textContent = text;

    $("activity").hidden = !text;
  }

  // ========================================
  // FULL-SCREEN PROJECTOR MODE
  // ========================================

  function fullscreenChanged() {
    const active = document.fullscreenElement === $("stage");

    $("fullscreen-text").textContent = active
      ? "Exit full screen"
      : "Full screen";

    $("fullscreen").setAttribute("aria-pressed", String(active));
  }

  $("fullscreen").addEventListener("click", async () => {
    try {
      if (document.fullscreenElement === $("stage")) {
        await document.exitFullscreen();
      } else if ($("stage").requestFullscreen && document.fullscreenEnabled) {
        await $("stage").requestFullscreen();
      } else {
        throw new Error("Fullscreen unsupported.");
      }
    } catch {
      status(
        "Full screen is unavailable. Use your browser’s full-screen or zoom controls.",
      );
    }
  });

  document.addEventListener("fullscreenchange", fullscreenChanged);

  // ========================================
  // SETTINGS AND PRESETS
  // ========================================

  $("mode").addEventListener("change", reset);

  parts.forEach((id) => {
    $(id).addEventListener("input", reset);
  });

  document
    .querySelectorAll("#classroomTimerPage [data-ct-minutes]")
    .forEach((button) => {
      button.addEventListener("click", () => {
        const minutes = Number(button.dataset.ctMinutes);

        $("hours").value = Math.floor(minutes / 60);
        $("minutes").value = minutes % 60;
        $("seconds").value = 0;

        reset();
      });
    });

  $("style").addEventListener("change", style);

  $("label").addEventListener("input", activity);

  // ========================================
  // TIMER BUTTONS
  // ========================================

  $("start").addEventListener("click", start);

  $("pause").addEventListener("click", pause);

  $("reset").addEventListener("click", reset);

  // Recalculate when returning to the tab.

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      tick();
    }
  });

  // ========================================
  // PAGE LIFECYCLE
  // ========================================

  window.addEventListener("pagehide", () => {
    clearInterval(ticker);

    ticker = null;

    if (state === "running") {
      elapsed = Math.min(total, measured());

      state = "paused";
    }

    closeAudio();
  });

  window.addEventListener("pageshow", (event) => {
    if (event.persisted) {
      controls();

      soundControls();

      render();

      if (state === "paused") {
        status("Paused. Press Resume to continue.");
      }
    }
  });

  // ========================================
  // INITIALISE
  // ========================================

  style();

  activity();

  reset();
})();
