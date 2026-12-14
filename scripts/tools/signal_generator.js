/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

(() => {
  "use strict";

  const $ = (id) => document.getElementById(`sg-${id}`);

  const Audio = window.AudioContext || window.webkitAudioContext;

  const TAU = 2 * Math.PI;

  const types = ["sine", "square", "triangle", "sawtooth"];

  let context;
  let voices = [];
  let master;
  let timer;
  let endTime;

  let pending = false;
  let playing = false;
  let ticket = 0;

  // ========================================
  // STATUS AND INPUT VALIDATION
  // ========================================

  function status(text, error = false) {
    $("status").textContent = text;
    $("status").dataset.error = String(error);
  }

  function settings() {
    const dual = $("dual").checked;

    const f1 = Number($("frequency1").value);
    const f2 = Number($("frequency2").value);

    const wave1 = $("wave1").value;
    const wave2 = $("wave2").value;

    const valid = (f) => Number.isFinite(f) && f >= 1 && f <= 20000;

    if (!valid(f1) || (dual && !valid(f2))) {
      throw new Error("Enter frequencies from 1 to 20,000 Hz.");
    }

    if (!types.includes(wave1) || !types.includes(wave2)) {
      throw new Error("Choose a valid waveform.");
    }

    const volume = Number($("volume").value) / 100;

    if (!Number.isFinite(volume) || volume < 0 || volume > 0.25) {
      throw new Error("Choose a digital amplitude from 0 to 25%.");
    }

    return {
      dual,
      f1,
      f2,
      wave1,
      wave2,
      volume,
    };
  }

  const pretty = (n) => Number(n.toPrecision(6)).toString();

  const period = (f) => `${pretty(1000 / f)} ms`;

  // ========================================
  // MATHEMATICAL WAVEFORMS
  // ========================================

  // Ideal waveforms for the graphs.
  // Actual audio oscillators are band-limited.

  function waveform(type, cycles) {
    const phase = cycles - Math.floor(cycles);

    switch (type) {
      case "sine":
        return Math.sin(TAU * phase);

      case "square":
        return phase < 0.5 ? 1 : -1;

      case "triangle":
        return (2 / Math.PI) * Math.asin(Math.sin(TAU * phase));

      case "sawtooth":
        return 2 * (phase - Math.floor(phase + 0.5));
    }
  }

  // ========================================
  // GRAPH DRAWING
  // ========================================

  function chart(id, seconds, functions, yLabel) {
    const canvas = $(id);
    const ctx = canvas.getContext("2d");

    const w = canvas.width;
    const h = canvas.height;

    const l = 80;
    const r = w - 24;
    const t = 18;
    const b = h - 54;

    const Y = (a) => b - ((a + 1.1) / 2.2) * (b - t);

    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(0, 0, w, h);

    ctx.font = "17px Roboto, sans-serif";

    const useMs = seconds < 1;

    for (let i = 0; i <= 4; i++) {
      const x = l + ((r - l) * i) / 4;
      const y = Y(1 - i * 0.5);

      ctx.strokeStyle = i === 2 ? "#8293a7" : "#d5dce5";

      ctx.lineWidth = 1;

      ctx.beginPath();
      ctx.moveTo(l, y);
      ctx.lineTo(r, y);
      ctx.stroke();

      ctx.strokeStyle = "#d5dce5";

      ctx.beginPath();
      ctx.moveTo(x, t);
      ctx.lineTo(x, b);
      ctx.stroke();

      ctx.fillStyle = "#526174";

      ctx.textAlign = "right";

      ctx.fillText(String(1 - i * 0.5), l - 8, y + 6);

      ctx.textAlign = "center";

      ctx.fillText(
        String(
          Number((((seconds * i) / 4) * (useMs ? 1000 : 1)).toPrecision(4)),
        ),
        x,
        b + 21,
      );
    }

    ctx.fillText(`Time (${useMs ? "ms" : "s"})`, (l + r) / 2, h - 7);

    ctx.save();

    ctx.translate(17, (t + b) / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(yLabel, 0, 0);

    ctx.restore();

    ctx.save();

    ctx.beginPath();
    ctx.rect(l, t, r - l, b - t);
    ctx.clip();

    functions.forEach((fn, j) => {
      ctx.strokeStyle = "#185bb1";
      ctx.lineWidth = 2.5;

      ctx.setLineDash(j ? [7, 4] : []);

      ctx.beginPath();

      for (let i = 0; i <= 1600; i++) {
        const x = l + ((r - l) * i) / 1600;

        const y = Y(fn((seconds * i) / 1600));

        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }

      ctx.stroke();
    });

    ctx.restore();
  }

  // ========================================
  // LIVE GRAPH PREVIEW
  // ========================================

  function preview(s) {
    $("display").textContent = s.dual
      ? `${pretty(s.f1)} + ${pretty(s.f2)} Hz`
      : `${pretty(s.f1)} Hz`;

    $("period1").textContent = period(s.f1);

    $("period2").textContent = s.dual ? period(s.f2) : "—";

    const difference = Math.abs(s.f1 - s.f2);

    $("beats").textContent = s.dual ? `${pretty(difference)} Hz` : "—";

    const span = 4 / Math.max(s.f1, s.dual ? s.f2 : s.f1);

    const fn = (time) => {
      const a = waveform(s.wave1, time * s.f1);

      return s.dual ? (a + waveform(s.wave2, time * s.f2)) / 2 : a;
    };

    chart("graph", span, [fn], "Normalised signal");

    const beat =
      s.dual && s.wave1 === "sine" && s.wave2 === "sine" && difference > 0;

    $("envelope-wrap").hidden = !beat;

    if (beat) {
      const env = (time) => Math.abs(Math.cos(Math.PI * difference * time));

      chart("envelope", 2 / difference, [env, (t) => -env(t)], "Amplitude");
    }
  }

  // ========================================
  // INTERFACE CONTROLS
  // ========================================

  function controls() {
    $("start").disabled = pending || playing || !Audio;

    $("stop").disabled = !pending && !playing;

    $("duration").disabled = pending || playing;

    $("playing").textContent = pending
      ? "Starting…"
      : playing
        ? "Playing locally"
        : "Not playing";
  }

  // ========================================
  // LIVE AUDIO SETTINGS
  // ========================================

  function updateAudio(s) {
    if (!playing) return;

    if (Math.max(s.f1, s.dual ? s.f2 : s.f1) >= context.sampleRate / 2) {
      throw new Error(
        "The selected frequency is above this device’s usable digital frequency range.",
      );
    }

    const now = context.currentTime;

    const smooth = (param, value) => {
      param.cancelScheduledValues(now);
      param.setTargetAtTime(value, now, 0.015);
    };

    voices[0].osc.type = s.wave1;
    voices[1].osc.type = s.wave2;

    smooth(voices[0].osc.frequency, s.f1);

    smooth(voices[1].osc.frequency, s.dual ? s.f2 : s.f1);

    // Equal amplitudes when both tones are enabled.

    smooth(voices[0].gain.gain, s.dual ? 0.5 : 1);

    smooth(voices[1].gain.gain, s.dual ? 0.5 : 0);

    smooth(master.gain, s.volume);
  }

  function changed() {
    $("second").hidden = !$("dual").checked;

    $("volume-label").textContent = `${$("volume").value}%`;

    try {
      const s = settings();

      preview(s);
      updateAudio(s);

      if (!pending) {
        status(
          playing
            ? "Playing. Adjust settings live or select Stop."
            : "Ready. Sound plays only when you select Play signal.",
        );
      }
    } catch (error) {
      if (playing || pending) stop();

      $("display").textContent = "Invalid frequency";

      $("period1").textContent =
        $("period2").textContent =
        $("beats").textContent =
          "—";

      $("envelope-wrap").hidden = true;

      chart("graph", 0.01, [], "Normalised signal");

      status(error.message, true);
    }
  }

  // ========================================
  // STOP PLAYBACK
  // ========================================

  function stop(message = "Playback stopped.") {
    ++ticket;

    pending = playing = false;

    clearInterval(timer);

    const ctx = context;
    const gain = master;
    const oldVoices = voices;

    context = master = null;

    voices = [];

    // Fade out briefly to prevent abrupt clicks.

    if (ctx && ctx.state !== "closed") {
      if (gain && ctx.state === "running") {
        const now = ctx.currentTime;

        gain.gain.cancelScheduledValues(now);

        gain.gain.setTargetAtTime(0, now, 0.008);

        oldVoices.forEach((v) => {
          try {
            v.osc.stop(now + 0.05);
          } catch {}
        });

        setTimeout(() => {
          if (ctx.state !== "closed") {
            ctx.close().catch(() => {});
          }
        }, 75);
      } else {
        ctx.close().catch(() => {});
      }
    }

    $("remaining").textContent = "—";

    controls();
    status(message);
  }

  // ========================================
  // START PLAYBACK
  // ========================================

  async function start() {
    if (pending || playing) return;

    const id = ++ticket;

    try {
      settings();

      const duration = Number($("duration").value);

      if (![5, 15, 30, 60].includes(duration)) {
        throw new Error("Choose a playback duration.");
      }

      pending = true;

      controls();

      status("Starting audio…");

      const ctx = new Audio();

      context = ctx;

      await ctx.resume();

      if (id !== ticket) return;

      const active = settings();

      if (
        Math.max(active.f1, active.dual ? active.f2 : active.f1) >=
        ctx.sampleRate / 2
      ) {
        throw new Error(
          "This device cannot generate the selected digital frequency.",
        );
      }

      master = ctx.createGain();

      master.gain.value = 0;

      const gate = ctx.createGain();

      master.connect(gate).connect(ctx.destination);

      voices = [0, 1].map(() => {
        const osc = ctx.createOscillator();

        const gain = ctx.createGain();

        gain.gain.value = 0;

        osc.connect(gain);
        gain.connect(master);

        return { osc, gain };
      });

      const now = ctx.currentTime;

      // Fade out at the scheduled end of playback.

      gate.gain.setValueAtTime(1, now);

      gate.gain.setValueAtTime(1, now + duration - 0.05);

      gate.gain.linearRampToValueAtTime(0, now + duration);

      pending = false;
      playing = true;

      // Set frequencies before starting oscillators.

      voices[0].osc.frequency.value = active.f1;

      voices[1].osc.frequency.value = active.dual ? active.f2 : active.f1;

      updateAudio(active);

      voices.forEach((v) => {
        v.osc.start(now);
        v.osc.stop(now + duration);
      });

      endTime = now + duration;

      controls();

      status("Playing. Adjust settings live or select Stop.");

      const tick = () => {
        const left = endTime - ctx.currentTime;

        if (left <= 0) {
          stop("Playback finished.");
        } else {
          $("remaining").textContent = `${left.toFixed(1)} s`;
        }
      };

      tick();

      timer = setInterval(tick, 100);
    } catch (error) {
      if (id !== ticket) return;

      stop();

      status(error.message || "Audio playback could not start.", true);
    }
  }

  // ========================================
  // EVENT LISTENERS
  // ========================================

  // Numeric changes are committed on change,
  // such as when pressing Enter or leaving the field.

  for (const name of ["frequency1", "frequency2", "wave1", "wave2", "dual"]) {
    $(name).addEventListener("change", changed);
  }

  $("volume").addEventListener("input", changed);

  document
    .querySelectorAll("#signalGeneratorPage [data-sg-frequency]")
    .forEach((button) => {
      button.addEventListener("click", () => {
        $("frequency1").value = button.dataset.sgFrequency;

        changed();
      });
    });

  $("start").addEventListener("click", start);

  $("stop").addEventListener("click", () => stop());

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && (playing || pending)) {
      stop("Tab hidden. Playback stopped.");
    }
  });

  window.addEventListener("pagehide", () => stop());

  // ========================================
  // INITIALISE
  // ========================================

  changed();

  controls();

  if (!Audio) {
    status("This browser does not support Web Audio playback.", true);
  }
})();
