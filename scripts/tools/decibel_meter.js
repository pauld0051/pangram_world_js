/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

(() => {
  "use strict";

  const $ = (id) => document.getElementById(`dm-${id}`);
  const Audio = window.AudioContext || window.webkitAudioContext;

  const MAX = 10000;
  const FLOOR = -120;

  let context, stream, analyser, wave, spectrum, timer;

  let ticket = 0,
    pending = false,
    running = false,
    started = 0;

  let samples = [],
    offset = null,
    sum = 0,
    low = Infinity,
    high = 0;

  let clipping = false;

  const db = (power) => (power > 0 ? 10 * Math.log10(power) : -Infinity);

  const displayModes = {
    relative: {
      unit: "Relative dB · digital reference",
      help: "Relative to −120 dBFS; zero is the display floor, not acoustic silence. Not dB SPL.",
      axis: "Relative dB",
      meter: "Relative meter (0 to 120 dB)",
    },
    dbfs: {
      unit: "dBFS · digital RMS",
      help: "Relative to digital full scale; 0 dBFS is full scale, not silence.",
      axis: "dBFS",
      meter: "Digital signal meter (−120 to 0 dBFS)",
    },
    spl: {
      unit: "Estimated dB SPL · unweighted",
      help: "Estimated sound pressure level from your calibration, without frequency weighting.",
      axis: "Est. dB SPL",
      meter: "Calibrated estimate gauge (digital range)",
    },
  };

  const displayMode = () => $("mode-dbfs").checked ? "dbfs"
    : $("mode-spl").checked && offset !== null ? "spl" : "relative";

  const displayOffset = () => displayMode() === "relative" ? -FLOOR
    : displayMode() === "spl" ? offset : 0;

  const relativeLevel = (power) => Math.max(FLOOR, db(power)) - FLOOR;

  const level = (power) => displayMode() === "relative"
    ? relativeLevel(power) : db(power) + displayOffset();

  const fmt = (n) => (Number.isFinite(n) ? n.toFixed(1) : "−∞");

  // ========================================
  // STATUS
  // ========================================

  function status(text, error = false) {
    $("status").textContent = text;
    $("status").dataset.error = String(error);
  }

  // ========================================
  // GRAPH DRAWING
  // ========================================

  function chart(id, xmin, xmax, ymin, ymax, xLabel, yLabel, points) {
    const canvas = $(id);
    const ctx = canvas.getContext("2d");

    const w = canvas.width;
    const h = canvas.height;

    const l = 88;
    const r = w - 24;
    const t = 16;
    const b = h - 54;

    const X = (x) => l + ((x - xmin) / (xmax - xmin)) * (r - l);

    const Y = (y) => b - ((y - ymin) / (ymax - ymin)) * (b - t);

    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(0, 0, w, h);

    ctx.font = "17px Roboto, sans-serif";
    ctx.strokeStyle = "#d5dce5";
    ctx.lineWidth = 1;

    const tick = (n) =>
      Math.abs(n) < 0.00001 ? "0" : String(Number(n.toPrecision(3)));

    for (let i = 0; i <= 4; i++) {
      const y = t + ((b - t) * i) / 4;
      const x = l + ((r - l) * i) / 4;

      ctx.beginPath();
      ctx.moveTo(l, y);
      ctx.lineTo(r, y);
      ctx.moveTo(x, t);
      ctx.lineTo(x, b);
      ctx.stroke();

      ctx.fillStyle = "#526174";

      ctx.textAlign = "right";

      ctx.fillText(tick(ymax - ((ymax - ymin) * i) / 4), l - 8, y + 6);

      ctx.textAlign = "center";

      ctx.fillText(tick(xmin + ((xmax - xmin) * i) / 4), x, b + 21);
    }

    ctx.fillText(xLabel, (l + r) / 2, h - 7);

    ctx.save();
    ctx.translate(18, (t + b) / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(yLabel, 0, 0);
    ctx.restore();

    ctx.save();

    ctx.beginPath();
    ctx.rect(l, t, r - l, b - t);
    ctx.clip();

    ctx.strokeStyle = "#185bb1";
    ctx.lineWidth = 2.5;
    ctx.beginPath();

    points.forEach(([x, y], i) => {
      const a = X(x);
      const c = Y(Math.max(ymin, Math.min(ymax, y)));

      if (i === 0) {
        ctx.moveTo(a, c);
      } else {
        ctx.lineTo(a, c);
      }
    });

    ctx.stroke();

    if (points.length === 1) {
      ctx.fillStyle = "#185bb1";
      ctx.beginPath();

      ctx.arc(
        X(points[0][0]),
        Y(Math.max(ymin, Math.min(ymax, points[0][1]))),
        4,
        0,
        2 * Math.PI,
      );

      ctx.fill();
    }

    ctx.restore();
  }

  // ========================================
  // SOUND LEVEL HISTORY
  // ========================================

  function history() {
    const end = samples.at(-1)?.time ?? 0;

    const xmin = Math.max(0, end - 60);
    const xmax = Math.max(10, end);

    const base = displayOffset();

    const points = samples
      .filter((s) => s.time >= xmin)
      .map((s) => [s.time, Math.max(FLOOR, db(s.power)) + base]);

    const values = points.map((p) => p[1]);

    const ymin = values.length
      ? Math.floor(Math.min(...values) / 10) * 10
      : FLOOR + base;

    const ymax = values.length
      ? Math.max(ymin + 20, Math.ceil(Math.max(...values) / 10) * 10)
      : base;

    chart(
      "history",
      xmin,
      xmax,
      ymin,
      ymax,
      "Elapsed time (s)",
      displayModes[displayMode()].axis,
      points,
    );
  }

  // ========================================
  // DISPLAY MEASUREMENTS
  // ========================================

  function render() {
    const last = samples.at(-1);

    $("mode-spl").disabled = offset === null;
    if (offset === null && $("mode-spl").checked) {
      $("mode-relative").checked = true;
    }

    const info = displayModes[displayMode()];
    const base = displayOffset();
    $("unit").textContent = info.unit;
    if ($("mode-help").textContent !== info.help) {
      $("mode-help").textContent = info.help;
    }
    $("level").textContent = last ? fmt(level(last.power)) : "—";

    const meter = $("meter");
    meter.min = FLOOR + base;
    meter.max = base;
    meter.value = last ? Math.max(FLOOR, Math.min(0, db(last.power))) + base : FLOOR + base;
    meter.setAttribute("aria-label", info.unit);

    $("min").textContent = last ? fmt(level(low)) : "—";

    $("max").textContent = last ? fmt(level(high)) : "—";

    $("average").textContent = last ? fmt(level(sum / samples.length)) : "—";

    $("count").textContent =
      `${samples.length.toLocaleString("en-GB")} / ${(last?.time ?? 0).toFixed(1)} s`;

    $("clip").textContent = clipping
      ? "Warning: near-full-scale digital peaks detected; readings may be unreliable."
      : info.meter;

    $("csv").disabled = $("reset").disabled = !last;

    $("calibrate").disabled = !running || !last;

    $("uncalibrate").disabled = offset === null;

    $("calibration").textContent =
      offset === null
        ? "No calibration applied."
        : `Calibration offset: ${offset.toFixed(1)} dB. Applies to this session only.`;

    history();
  }

  function resetData(clearCalibration) {
    samples = [];

    sum = 0;
    low = Infinity;
    high = 0;
    clipping = false;

    if (clearCalibration) {
      offset = null;
    }

    started = performance.now();

    $("frequency").textContent = "Strongest FFT bin: —";

    chart("wave", 0, 40, -1, 1, "Time (ms)", "Amplitude", []);

    chart("spectrum", 0, 5000, -120, 0, "Frequency (Hz)", "Digital dB", []);

    render();
  }

  // ========================================
  // LIVE SOUND ANALYSIS
  // ========================================

  function sample() {
    if (
      !running ||
      context.state !== "running" ||
      stream.getAudioTracks()[0].muted
    )
      return;

    analyser.getFloatTimeDomainData(wave);

    let mean = 0;
    let peak = 0;
    let power = 0;

    for (const x of wave) {
      mean += x;
      peak = Math.max(peak, Math.abs(x));
    }

    mean /= wave.length;

    // Remove the DC component before calculating RMS.

    for (const x of wave) {
      power += (x - mean) ** 2;
    }

    power /= wave.length;

    const time = (performance.now() - started) / 1000;

    samples.push({ time, power, peak });

    sum += power;
    low = Math.min(low, power);
    high = Math.max(high, power);

    clipping ||= peak >= 0.99;

    const rate = context.sampleRate;

    // Live waveform.

    const wavePoints = [];

    const stride = Math.max(1, Math.floor(wave.length / 800));

    for (let i = 0; i < wave.length; i += stride) {
      wavePoints.push([(i * 1000) / rate, wave[i]]);
    }

    const extent = Math.max(0.02, Math.ceil(peak * 10) / 10);

    chart(
      "wave",
      0,
      (wave.length * 1000) / rate,
      -extent,
      extent,
      "Time (ms)",
      "Amplitude",
      wavePoints,
    );

    // Frequency spectrum.

    analyser.getFloatFrequencyData(spectrum);

    const bin = rate / analyser.fftSize;
    const limit = Math.min(5000, rate / 2);

    const frequencyPoints = [];

    let best = -Infinity;
    let index = 0;

    for (let i = 0; i < spectrum.length; i++) {
      const hz = i * bin;
      const y = spectrum[i];

      if (hz <= limit) {
        frequencyPoints.push([hz, Math.max(FLOOR, y)]);
      }

      if (hz >= 20 && hz <= 20000 && y > best) {
        best = y;
        index = i;
      }
    }

    chart(
      "spectrum",
      0,
      limit,
      FLOOR,
      0,
      "Frequency (Hz)",
      "Digital dB",
      frequencyPoints,
    );

    $("frequency").textContent =
      power > 1e-10 && Number.isFinite(best)
        ? `Strongest FFT bin: ${(index * bin).toFixed(1)} Hz · bin spacing ${bin.toFixed(1)} Hz`
        : "Strongest FFT bin: no clear signal";

    render();

    if (samples.length >= MAX) {
      stop("Sample limit reached. Download the CSV before starting again.");
    }
  }

  // ========================================
  // MICROPHONE CONTROLS
  // ========================================

  function controls() {
    $("start").disabled =
      pending || running || !Audio || !navigator.mediaDevices?.getUserMedia;

    $("stop").disabled = !pending && !running;

    $("device").disabled = $("interval").disabled = pending || running;

    $("calibrate").disabled = !running || !samples.length;
  }

  async function devices(selected = $("device").value) {
    try {
      const list = await navigator.mediaDevices.enumerateDevices();

      const inputs = list.filter(
        (d) =>
          d.kind === "audioinput" && d.deviceId && d.deviceId !== "default",
      );

      $("device").replaceChildren(new Option("Default microphone", ""));

      inputs.forEach((d, i) => {
        $("device").add(
          new Option(d.label || `Microphone ${i + 1}`, d.deviceId),
        );
      });

      if (inputs.some((d) => d.deviceId === selected)) {
        $("device").value = selected;
      }
    } catch {
      // Default microphone remains available.
    }
  }

  // ========================================
  // STOP MICROPHONE
  // ========================================

  function stop(
    message = "Microphone off. Measurements are available for export.",
  ) {
    ++ticket;

    pending = running = false;

    clearInterval(timer);

    stream?.getTracks().forEach((track) => track.stop());

    if (context && context.state !== "closed") {
      context.close().catch(() => {});
    }

    context = stream = analyser = wave = spectrum = null;

    controls();
    status(message);
  }

  // ========================================
  // START MICROPHONE
  // ========================================

  async function start() {
    if (pending || running) return;

    const id = ++ticket;

    pending = true;

    controls();

    status("Waiting for microphone permission…");

    let localStream;
    let localContext;

    try {
      localContext = new Audio();
      context = localContext;

      const resumed = localContext.resume();

      resumed.catch(() => {});

      const audio = {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
        channelCount: { ideal: 1 },
      };

      if ($("device").value) {
        audio.deviceId = {
          exact: $("device").value,
        };
      }

      localStream = await navigator.mediaDevices.getUserMedia({
        audio,
        video: false,
      });

      if (id !== ticket) {
        localStream.getTracks().forEach((t) => t.stop());
        return;
      }

      stream = localStream;

      await resumed;

      if (id !== ticket) return;

      analyser = context.createAnalyser();

      analyser.fftSize = 4096;
      analyser.smoothingTimeConstant = 0;

      // Do not connect microphone input to speakers.

      context.createMediaStreamSource(stream).connect(analyser);

      wave = new Float32Array(analyser.fftSize);

      spectrum = new Float32Array(analyser.frequencyBinCount);

      const track = stream.getAudioTracks()[0];
      const settings = track.getSettings();

      const labels = [
        ["autoGainControl", "Automatic gain"],
        ["noiseSuppression", "Noise suppression"],
        ["echoCancellation", "Echo cancellation"],
      ];

      $("processing").textContent =
        labels
          .map(
            ([key, name]) =>
              `${name}: ${
                settings[key] === false
                  ? "off"
                  : settings[key] === true
                    ? "on"
                    : "unknown"
              }`,
          )
          .join(" · ") + ". Hardware processing may still occur.";

      track.addEventListener("ended", () => {
        if (id === ticket) {
          stop("Microphone disconnected.");
        }
      });

      track.addEventListener("mute", () => {
        if (id === ticket) {
          status("Microphone temporarily muted; samples are skipped.", true);
        }
      });

      track.addEventListener("unmute", () => {
        if (id === ticket) {
          status("Measuring locally.");
        }
      });

      pending = false;
      running = true;

      resetData(true);
      controls();

      status("Measuring locally. Stop to release the microphone.");

      timer = setInterval(sample, Number($("interval").value));

      devices(settings.deviceId || $("device").value);
    } catch (error) {
      if (id !== ticket) return;

      stop();

      status(
        error.name === "NotAllowedError"
          ? "Microphone access denied. Check browser permissions and try again."
          : `Could not start microphone: ${error.message}`,
        true,
      );
    }
  }

  // ========================================
  // CALIBRATION
  // ========================================

  function calibrate() {
    const ref = Number($("reference").value);

    if (
      !$("reference").value ||
      !Number.isFinite(ref) ||
      ref < 20 ||
      ref > 130
    ) {
      status("Enter a reference level between 20 and 130 dB SPL.", true);
      return;
    }

    const now = (performance.now() - started) / 1000;

    const recent = samples.filter((s) => s.time >= now - 3);

    if (
      recent.length < 3 ||
      recent.at(-1).time - recent[0].time < 1.8 ||
      now - recent.at(-1).time > (1.5 * Number($("interval").value)) / 1000 ||
      recent.some((s) => s.peak >= 0.99 || s.power <= 1e-10)
    ) {
      status(
        "Use a steady, clearly detectable, unclipped reference sound for at least three seconds.",
        true,
      );
      return;
    }

    const average = recent.reduce((a, s) => a + s.power, 0) / recent.length;

    offset = ref - db(average);
    $("mode-spl").disabled = false;
    $("mode-spl").checked = true;

    render();

    status(
      "Calibration applied to this session. Keep microphone gain and conditions unchanged.",
    );
  }

  // ========================================
  // CSV EXPORT
  // ========================================

  function download() {
    if (!samples.length) return;

    const rows = [
      "elapsed_s,rms_dbfs,estimated_unweighted_db_spl,peak_full_scale,relative_db_above_minus120_dbfs",
    ];

    for (const s of samples) {
      const d = db(s.power);

      rows.push(
        [
          s.time.toFixed(3),

          Number.isFinite(d) ? d.toFixed(3) : "",

          offset !== null && Number.isFinite(d) ? (d + offset).toFixed(3) : "",

          s.peak.toFixed(6),
          relativeLevel(s.power).toFixed(3),
        ].join(","),
      );
    }

    const url = URL.createObjectURL(
      new Blob([rows.join("\r\n") + "\r\n"], {
        type: "text/csv;charset=utf-8",
      }),
    );

    const a = document.createElement("a");

    a.href = url;
    a.download = "pangram-world-sound-levels.csv";

    document.body.appendChild(a);

    a.click();
    a.remove();

    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  // ========================================
  // EVENT LISTENERS
  // ========================================

  $("start").addEventListener("click", start);

  $("stop").addEventListener("click", () => stop());

  $("reset").addEventListener("click", () => {
    resetData(false);

    status(
      running
        ? "Measurements reset. Measuring locally."
        : "Measurements reset. Microphone off.",
    );
  });

  ["relative", "dbfs", "spl"].forEach((mode) => {
    $("mode-" + mode).addEventListener("change", render);
  });

  $("calibrate").addEventListener("click", calibrate);

  $("uncalibrate").addEventListener("click", () => {
    offset = null;

    render();

    status("Calibration removed. Estimated dB SPL is unavailable until recalibrated.");
  });

  $("csv").addEventListener("click", download);

  window.addEventListener("pagehide", () => stop());

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && (running || pending)) {
      stop(
        "Tab hidden. Microphone released; export your measurements before restarting.",
      );
    }
  });

  // ========================================
  // INITIALISE
  // ========================================

  resetData(true);

  controls();

  if (!Audio || !navigator.mediaDevices?.getUserMedia) {
    status(
      "Microphone access requires a supported browser on HTTPS or localhost.",
      true,
    );
  } else {
    devices();
  }
})();
