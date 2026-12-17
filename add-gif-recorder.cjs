/* Pangram World: local GIF screen recorder migration */

const fs = require("node:fs");
const path = require("node:path");
const root = __dirname;
const apply = process.argv.includes("--apply");

const read = (f) =>
  fs.readFileSync(path.join(root, f), "utf8").replace(/\r\n/g, "\n");

const files = new Map();
const put = (f, s) => files.set(f, s);

const name = "GIF Screen Recorder";
const description =
  "Record a screen, window or browser tab, select a region, trim the clip and create an animated GIF locally in your browser.";
const slug = "gif_screen_recorder";
const url = "/tools_pages/" + slug + ".html";

/* =========================================
   SCREEN RECORDER
   ========================================= */

function recorderApp() {
  "use strict";

  const $ = (id) => document.getElementById("gc-" + id);

  const video = $("video");
  const stage = $("stage");
  const box = $("crop");
  const empty = $("empty");

  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

  const clock = (n) =>
    `${Math.floor(n / 60)}:${String(Math.floor(n % 60)).padStart(2, "0")}`;

  const size = (n) =>
    n < 1048576
      ? `${(n / 1024).toFixed(1)} KB`
      : `${(n / 1048576).toFixed(2)} MB`;

  const note = (text, kind = "info") => {
    $("status").className = "alert alert-" + kind + " mb-3";
    $("status").textContent = text;
  };

  let phase = "idle";
  let stream = null;
  let media = null;
  let clipURL = "";
  let gifURL = "";
  let take = 0;
  let chunks = [];
  let totalBytes = 0;
  let started = 0;
  let timer = 0;
  let duration = 0;
  let maxSeconds = 30;
  let sw = 0;
  let sh = 0;
  let crop = { x: 0, y: 0, w: 0, h: 0 };
  let drag = null;
  let encoding = null;
  let limitNote = "";

  const supported = !!(
    window.isSecureContext &&
    navigator.mediaDevices?.getDisplayMedia &&
    window.MediaRecorder &&
    window.Worker
  );

  function releaseStream() {
    if (stream) {
      const old = stream;
      stream = null;
      old.getTracks().forEach((t) => t.stop());
    }
  }

  function clearGIF() {
    if (gifURL) URL.revokeObjectURL(gifURL);

    gifURL = "";
    $("result").hidden = true;
    $("gif").removeAttribute("src");
    $("download").removeAttribute("href");
  }

  function clearMedia() {
    clearInterval(timer);
    releaseStream();

    video.pause();
    video.srcObject = null;
    video.removeAttribute("src");
    video.load();

    if (clipURL) URL.revokeObjectURL(clipURL);

    clipURL = "";
    clearGIF();

    chunks = [];
    media = null;
    duration = 0;
    sw = sh = 0;
    drag = null;
  }

  function ui() {
    const editable = phase === "preview" || phase === "review";

    const busy = [
      "picking",
      "starting",
      "recording",
      "stopping",
      "loading",
      "encoding",
    ].includes(phase);

    $("choose").disabled = !supported || busy;

    $("choose").textContent =
      phase === "review" ? "Choose new source" : "Choose screen, window or tab";

    $("start").disabled = phase !== "preview";
    $("stop").disabled = phase !== "recording";
    $("discard").disabled = busy || phase === "idle";
    $("create").disabled = phase !== "review";
    $("cancel").hidden = phase !== "encoding";
    $("progress-wrap").hidden = phase !== "encoding";

    $("review").hidden = !(phase === "review" || phase === "encoding");

    stage.hidden = !sw;
    empty.hidden = !!sw;

    for (const id of ["x", "y", "w", "h", "full"]) {
      $(id).disabled = !editable;
    }

    for (const id of ["fps", "edge", "colours", "loop"]) {
      $(id).disabled = phase === "encoding";
    }

    $("limit").disabled = ["recording", "starting", "stopping"].includes(phase);

    for (const id of ["trim-start", "trim-end", "seek", "play"]) {
      $(id).disabled = phase !== "review";
    }

    stage.classList.toggle("gc-editable", editable);
    box.hidden = !sw;

    updateCrop();
  }

  /* Region selection */

  function setCrop(x, y, w, h) {
    if (!sw || !sh) return;

    x = clamp(Math.round(x) || 0, 0, sw - 1);
    y = clamp(Math.round(y) || 0, 0, sh - 1);
    w = clamp(Math.round(w) || 1, 1, sw - x);
    h = clamp(Math.round(h) || 1, 1, sh - y);

    crop = { x, y, w, h };
    updateCrop();
  }

  function updateCrop() {
    if (!sw || !sh) {
      $("dimensions").textContent = "No capture source selected.";
      return;
    }

    box.style.left = (100 * crop.x) / sw + "%";
    box.style.top = (100 * crop.y) / sh + "%";
    box.style.width = (100 * crop.w) / sw + "%";
    box.style.height = (100 * crop.h) / sh + "%";

    for (const id of ["x", "y", "w", "h"]) {
      $(id).value = crop[id];
    }

    $("x").max = sw - 1;
    $("y").max = sh - 1;
    $("w").max = sw - crop.x;
    $("h").max = sh - crop.y;

    const scale = Math.min(
      1,
      Number($("edge").value) / Math.max(crop.w, crop.h),
    );

    $("dimensions").textContent =
      `Source ${sw} × ${sh} px | ` +
      `Crop ${crop.w} × ${crop.h} px | ` +
      `GIF ${Math.max(1, Math.round(crop.w * scale))} × ` +
      `${Math.max(1, Math.round(crop.h * scale))} px`;
  }

  const editable = () => phase === "preview" || phase === "review";

  function point(e) {
    const r = stage.getBoundingClientRect();

    return {
      x: clamp(((e.clientX - r.left) * sw) / r.width, 0, sw),
      y: clamp(((e.clientY - r.top) * sh) / r.height, 0, sh),
    };
  }

  stage.addEventListener("pointerdown", (e) => {
    if (!editable() || e.button !== 0) return;

    e.preventDefault();

    drag = {
      ...point(e),
      id: e.pointerId,
      old: { ...crop },
    };

    stage.setPointerCapture(e.pointerId);
  });

  stage.addEventListener("pointermove", (e) => {
    if (!drag || drag.id !== e.pointerId) return;

    const p = point(e);

    setCrop(
      Math.min(drag.x, p.x),
      Math.min(drag.y, p.y),
      Math.abs(p.x - drag.x),
      Math.abs(p.y - drag.y),
    );
  });

  function endDrag(e) {
    if (!drag || drag.id !== e.pointerId) return;

    if (crop.w < 4 || crop.h < 4 || e.type === "pointercancel") {
      setCrop(drag.old.x, drag.old.y, drag.old.w, drag.old.h);
    }

    drag = null;
  }

  stage.addEventListener("pointerup", endDrag);
  stage.addEventListener("pointercancel", endDrag);

  for (const id of ["x", "y", "w", "h"]) {
    $(id).addEventListener("change", () => {
      setCrop(...["x", "y", "w", "h"].map((k) => Number($(k).value)));
    });
  }

  $("full").addEventListener("click", () => setCrop(0, 0, sw, sh));
  $("edge").addEventListener("change", updateCrop);

  video.addEventListener("resize", () => {
    if (
      phase !== "preview" ||
      !sw ||
      !sh ||
      !video.videoWidth ||
      !video.videoHeight
    )
      return;

    const f = [crop.x / sw, crop.y / sh, crop.w / sw, crop.h / sh];

    sw = video.videoWidth;
    sh = video.videoHeight;

    setCrop(f[0] * sw, f[1] * sh, f[2] * sw, f[3] * sh);
  });

  /* Video loading and seeking */

  function waitEvent(element, event, action, signal, ms = 12000) {
    return new Promise((resolve, reject) => {
      let timeout;

      const clean = () => {
        clearTimeout(timeout);
        element.removeEventListener(event, ok);
        element.removeEventListener("error", bad);
        signal?.removeEventListener("abort", cancel);
      };

      const ok = () => {
        clean();
        resolve();
      };

      const bad = () => {
        clean();
        reject(Error("Video could not be decoded."));
      };

      const cancel = () => {
        clean();
        reject(new DOMException("Cancelled", "AbortError"));
      };

      if (signal?.aborted) return cancel();

      element.addEventListener(event, ok, { once: true });
      element.addEventListener("error", bad, { once: true });
      signal?.addEventListener("abort", cancel, { once: true });

      timeout = setTimeout(() => {
        clean();
        reject(Error("Video operation timed out."));
      }, ms);

      try {
        action?.();
      } catch (e) {
        clean();
        reject(e);
      }
    });
  }

  async function seek(v, t, signal) {
    if (signal?.aborted) {
      throw new DOMException("Cancelled", "AbortError");
    }

    if (Math.abs(v.currentTime - t) < 0.0005 && v.readyState >= 2 && !v.seeking)
      return;

    await waitEvent(
      v,
      "seeked",
      () => {
        v.currentTime = t;
      },
      signal,
    );
  }

  /* Choose capture source */

  async function choose() {
    if (!supported) return;

    const previous = phase;

    phase = "picking";
    ui();

    note("Choose what to share in your browser’s permission window.");

    let selected;

    try {
      selected = await navigator.mediaDevices.getDisplayMedia({
        video: {
          frameRate: { ideal: 30, max: 30 },
        },
        audio: false,
      });
    } catch (e) {
      phase = previous;
      ui();

      note(
        e.name === "NotAllowedError"
          ? "Screen sharing cancelled or not permitted."
          : "Could not start screen sharing: " + e.message,
        "warning",
      );

      return;
    }

    clearMedia();

    stream = selected;
    phase = "starting";
    ui();

    const track = stream.getVideoTracks()[0];

    if (!track) {
      clearMedia();
      phase = "idle";
      ui();
      note("No video source was shared.", "warning");
      return;
    }

    track.addEventListener("ended", () => {
      if (stream !== selected) return;

      if (phase === "recording") {
        stop("Screen sharing ended.");
      } else if (phase === "preview" || phase === "starting") {
        clearMedia();
        phase = "idle";
        ui();
        note("Screen sharing ended. Choose a new source.", "warning");
      }
    });

    try {
      await waitEvent(
        video,
        "loadedmetadata",
        () => {
          video.srcObject = selected;
        },
        null,
      );

      await video.play();

      if (stream !== selected) return;

      sw = video.videoWidth;
      sh = video.videoHeight;

      if (!sw || !sh) {
        throw Error("The shared video has no dimensions.");
      }

      setCrop(0, 0, sw, sh);

      phase = "preview";
      ui();

      note(
        "Source ready. Drag a rectangle or use the pixel fields. Start recording when ready.",
        "success",
      );
    } catch (e) {
      clearMedia();
      phase = "idle";
      ui();
      note(e.message, "danger");
    }
  }

  /* Record video */

  function start() {
    if (phase !== "preview" || !stream) return;

    clearGIF();

    chunks = [];
    totalBytes = 0;
    limitNote = "";

    maxSeconds = Number($("limit").value);

    const mime = [
      "video/webm;codecs=vp8",
      "video/webm;codecs=vp9",
      "video/webm",
      "video/mp4",
    ].find((t) => MediaRecorder.isTypeSupported(t));

    const active = stream;

    try {
      media = new MediaRecorder(active, {
        ...(mime ? { mimeType: mime } : {}),
        videoBitsPerSecond: 8000000,
      });

      media.ondataavailable = (event) => {
        if (event.data.size) {
          chunks.push(event.data);
          totalBytes += event.data.size;
        }

        if (
          phase === "recording" &&
          (totalBytes > 100 * 1024 * 1024 ||
            performance.now() - started >= maxSeconds * 1000)
        ) {
          stop(
            totalBytes > 100 * 1024 * 1024
              ? "Recording size limit reached."
              : "Recording time limit reached.",
          );
        }
      };

      media.onerror = () => {
        limitNote = "Recording failed.";
        if (phase === "recording") stop(limitNote);
      };

      const current = media;

      media.onstop = () => {
        if (media === current) {
          finishRecording(current.mimeType || mime || "video/webm");
        }
      };

      media.start(500);

      started = performance.now();
      phase = "recording";

      ui();

      note(
        "Recording. Switch to your chosen source; use Stop sharing in the browser to finish from another tab or window.",
      );

      $("elapsed").textContent = "0:00";

      timer = setInterval(() => {
        const elapsed = (performance.now() - started) / 1000;
        $("elapsed").textContent = clock(elapsed);

        if (elapsed >= maxSeconds) {
          stop("Recording time limit reached.");
        }
      }, 250);
    } catch (e) {
      releaseStream();
      clearMedia();

      phase = "idle";
      ui();

      note("Could not start recording: " + e.message, "danger");
    }
  }

  function stop(message = "Recording stopped.") {
    if (phase !== "recording") return;

    limitNote = message;
    phase = "stopping";

    clearInterval(timer);
    ui();

    if (media && media.state !== "inactive") {
      media.stop();
    }

    releaseStream();

    note("Finishing the recording…");
  }

  async function finishRecording(mime) {
    const measured = Math.max(0.05, (performance.now() - started) / 1000);

    const fraction =
      sw && sh
        ? [crop.x / sw, crop.y / sh, crop.w / sw, crop.h / sh]
        : [0, 0, 1, 1];

    clearInterval(timer);
    releaseStream();

    phase = "loading";
    ui();

    const blob = new Blob(chunks, { type: mime });

    chunks = [];
    media = null;

    if (!blob.size) {
      clearMedia();
      phase = "idle";
      ui();

      note("No video data was captured. Try a longer recording.", "warning");

      return;
    }

    try {
      video.pause();
      video.srcObject = null;

      clipURL = URL.createObjectURL(blob);

      await waitEvent(
        video,
        "loadeddata",
        () => {
          video.src = clipURL;
          video.load();
        },
        null,
      );

      sw = video.videoWidth;
      sh = video.videoHeight;

      if (!sw || !sh) {
        throw Error("Recording has no video frames.");
      }

      // Some MediaRecorder WebM files do not declare duration.
      if (!Number.isFinite(video.duration)) {
        try {
          await waitEvent(
            video,
            "seeked",
            () => {
              video.currentTime = 1e10;
            },
            null,
            8000,
          );
        } catch {}
      }

      duration =
        Number.isFinite(video.duration) &&
        video.duration > 0 &&
        video.duration <= measured + 5
          ? video.duration
          : measured;

      await seek(video, 0);

      setCrop(
        fraction[0] * sw,
        fraction[1] * sh,
        fraction[2] * sw,
        fraction[3] * sh,
      );

      $("trim-start").value = "0";
      $("trim-start").max = duration;

      $("trim-end").value = duration.toFixed(3);
      $("trim-end").max = duration;

      $("seek").max = duration;
      $("seek").value = 0;

      $("elapsed").textContent = clock(duration);

      $("clip-info").textContent =
        `${duration.toFixed(2)} s · Temporary video ${size(blob.size)}`;

      take++;
      phase = "review";

      ui();

      note(
        `${limitNote || "Recording complete."} Adjust the crop and trim, then create the GIF.`,
        "success",
      );
    } catch (e) {
      clearMedia();
      phase = "idle";
      ui();

      note("Could not open recording: " + e.message, "danger");
    }
  }

  $("choose").addEventListener("click", choose);
  $("start").addEventListener("click", start);
  $("stop").addEventListener("click", () => stop());

  $("discard").addEventListener("click", () => {
    clearMedia();
    phase = "idle";

    $("elapsed").textContent = "0:00";

    ui();
    note("Choose a source to begin.");
  });

  $("play").addEventListener("click", () => {
    if (phase !== "review") return;

    if (video.paused) {
      video.play().catch((e) => note(e.message, "warning"));
    } else {
      video.pause();
    }
  });

  video.addEventListener("play", () => {
    $("play").textContent = "Pause preview";
  });

  video.addEventListener("pause", () => {
    $("play").textContent = "Play preview";
  });

  video.addEventListener("timeupdate", () => {
    if (phase === "review") {
      $("seek").value = Math.min(duration, video.currentTime);
    }
  });

  $("seek").addEventListener("input", () => {
    if (phase === "review") {
      video.pause();
      video.currentTime = Number($("seek").value);
    }
  });

  /* =========================================
     GIF ENCODING
     ========================================= */

  function workerRequest(worker, message, transfer, signal) {
    return new Promise((resolve, reject) => {
      let timeout;

      const clean = () => {
        clearTimeout(timeout);
        worker.onmessage = null;
        worker.onerror = null;
        signal.removeEventListener("abort", cancel);
      };

      const cancel = () => {
        clean();
        reject(new DOMException("Cancelled", "AbortError"));
      };

      if (signal.aborted) return cancel();

      worker.onmessage = (e) => {
        clean();

        if (e.data.error) {
          reject(Error(e.data.error));
        } else {
          resolve(e.data);
        }
      };

      worker.onerror = (e) => {
        clean();
        reject(Error(e.message || "GIF encoder could not load."));
      };

      signal.addEventListener("abort", cancel, { once: true });

      timeout = setTimeout(() => {
        clean();
        reject(Error("GIF encoder timed out."));
      }, 60000);

      try {
        worker.postMessage(message, transfer);
      } catch (e) {
        clean();
        reject(e);
      }
    });
  }

  async function create() {
    if (phase !== "review" || !clipURL) return;

    const a = Number($("trim-start").value);
    const b = Number($("trim-end").value);
    const fps = Number($("fps").value);
    const edge = Number($("edge").value);
    const colours = Number($("colours").value);

    if (
      !$("trim-start").value.trim() ||
      !$("trim-end").value.trim() ||
      !Number.isFinite(a) ||
      !Number.isFinite(b) ||
      a < 0 ||
      b <= a ||
      a >= duration ||
      b > duration + 0.001
    ) {
      note("Enter a valid start and end time within the recording.", "warning");
      return;
    }

    const end = Math.min(b, duration);

    const scale = Math.min(1, edge / Math.max(crop.w, crop.h));

    const w = Math.max(1, Math.round(crop.w * scale));
    const h = Math.max(1, Math.round(crop.h * scale));
    const frames = Math.max(1, Math.ceil((end - a) * fps));

    if (w * h * frames > 220000000) {
      note(
        "This GIF is too large to encode comfortably. Shorten the clip or reduce its size or frame rate.",
        "warning",
      );
      return;
    }

    const region = { ...crop };
    const loop = $("loop").checked ? 0 : -1;

    video.pause();
    clearGIF();

    phase = "encoding";

    ui();

    $("progress").max = frames;
    $("progress").value = 0;
    $("progress-text").textContent = "Preparing GIF…";

    const controller = new AbortController();
    encoding = controller;

    let worker;

    const decoder = video;

    try {
      worker = new Worker("/scripts/tools/gif_screen_recorder_worker.js", {
        type: "module",
      });

      await workerRequest(
        worker,
        { type: "init", w, h, colours, loop },
        [],
        controller.signal,
      );

      const canvas = document.createElement("canvas");

      canvas.width = w;
      canvas.height = h;

      const ctx = canvas.getContext("2d", {
        alpha: false,
        willReadFrequently: true,
      });

      if (!ctx) throw Error("Canvas is unavailable.");

      for (let i = 0; i < frames; i++) {
        const t = a + i / fps;

        await seek(
          decoder,
          Math.min(t, Math.max(0, duration - 0.001)),
          controller.signal,
        );

        ctx.drawImage(
          decoder,
          region.x,
          region.y,
          region.w,
          region.h,
          0,
          0,
          w,
          h,
        );

        const rgba = ctx.getImageData(0, 0, w, h).data;

        const delay = Math.max(
          20,
          Math.round((Math.min(end, t + 1 / fps) - a) * 100) * 10 -
            Math.round((t - a) * 100) * 10,
        );

        await workerRequest(
          worker,
          { type: "frame", rgba: rgba.buffer, delay },
          [rgba.buffer],
          controller.signal,
        );

        $("progress").value = i + 1;

        $("progress-text").textContent =
          `Frame ${i + 1} of ${frames} (${Math.round(((i + 1) * 100) / frames)}%)`;

        if (i === 0 || i % 10 === 0) {
          note("Creating GIF locally. Keep this tab open.");
        }
      }

      const result = await workerRequest(
        worker,
        { type: "finish" },
        [],
        controller.signal,
      );

      const blob = new Blob([result.bytes], {
        type: "image/gif",
      });

      gifURL = URL.createObjectURL(blob);

      $("gif").src = gifURL;
      $("download").href = gifURL;

      $("download").download = `pangram-screen-${take}.gif`;

      $("result-info").textContent =
        `${w} × ${h} px · ${frames} frames · ${size(blob.size)}`;

      $("result").hidden = false;

      note("Your GIF is ready to preview and download.", "success");
    } catch (e) {
      note(
        e.name === "AbortError"
          ? "GIF creation cancelled. Your recording is still available."
          : "GIF creation failed: " + e.message,
        "warning",
      );
    } finally {
      worker?.terminate();

      encoding = null;
      phase = "review";

      ui();

      $("seek").value = Math.min(duration, video.currentTime);
    }
  }

  $("create").addEventListener("click", create);

  $("cancel").addEventListener("click", () => {
    encoding?.abort();
  });

  window.addEventListener("pagehide", () => {
    encoding?.abort();
    clearInterval(timer);
    releaseStream();
  });

  window.addEventListener("pageshow", (e) => {
    if (e.persisted) {
      clearMedia();
      phase = "idle";
      ui();
      note("Choose a source to begin.");
    }
  });

  ui();

  if (!supported) {
    note(
      "Screen recording requires a supported desktop browser and HTTPS (or localhost). Try Chrome or Edge.",
      "warning",
    );
  }
}

/* =========================================
   BACKGROUND GIF ENCODING WORKER
   ========================================= */

function encoderWorker() {
  let encoder;
  let width;
  let height;
  let colours;
  let loop;

  self.onmessage = ({ data: m }) => {
    try {
      if (m.type === "init") {
        width = m.w;
        height = m.h;
        colours = m.colours;
        loop = m.loop;

        encoder = GIFEncoder();

        self.postMessage({ ok: true });
      } else if (m.type === "frame") {
        const rgba = new Uint8ClampedArray(m.rgba);

        const palette = quantize(rgba, colours, {
          format: "rgb565",
        });

        const index = applyPalette(rgba, palette, {
          format: "rgb565",
        });

        encoder.writeFrame(index, width, height, {
          palette,
          delay: m.delay,
          repeat: loop,
        });

        if (encoder.bytesView().byteLength > 64 * 1024 * 1024) {
          throw Error(
            "GIF exceeds 64 MB. Reduce size, frame rate or duration.",
          );
        }

        self.postMessage({ ok: true });
      } else if (m.type === "finish") {
        encoder.finish();

        const bytes = encoder.bytes();

        self.postMessage({ bytes }, [bytes.buffer]);

        encoder = null;
      }
    } catch (e) {
      self.postMessage({
        error: e.message || "Encoding failed.",
      });
    }
  };
}

/* =========================================
   PAGE CSS
   ========================================= */

const css = `
/* Pangram World: GIF screen recorder */

#gc-page [hidden] {
  display:none !important;
}

#gc-page .gc-panel {
  background:white;
  border:1px solid #dce1e6;
  border-radius:1rem;
  padding:clamp(1rem,2.4vw,1.6rem);
  box-shadow:0 .25rem .8rem #18263c0b;
}

#gc-page .gc-stage {
  position:relative;
  overflow:hidden;
  background:#101827;
  border-radius:.65rem;
  line-height:0;
  isolation:isolate;
  width:100%;
  margin-inline:auto;
}

#gc-page .gc-stage video {
  display:block;
  width:100%;
  height:auto;
  max-width:100%;
  pointer-events:none;
}

#gc-page .gc-stage.gc-editable {
  cursor:crosshair;
  touch-action:none;
}

#gc-page .gc-crop {
  position:absolute;
  border:2px solid #ffdc65;
  box-shadow:0 0 0 9999px #0b1429a0;
  pointer-events:none;
}

#gc-page .gc-empty {
  min-height:240px;
  background:#172337;
  border-radius:.65rem;
  display:grid;
  place-items:center;
  color:#fff;
  text-align:center;
  padding:1.5rem;
}

#gc-page .gc-empty .material-symbols-outlined {
  font-size:3rem;
  color:#f4d58d;
}

#gc-page .gc-toolbar {
  display:flex;
  flex-wrap:wrap;
  gap:.55rem;
  align-items:center;
}

#gc-page .gc-fields {
  display:grid;
  grid-template-columns:repeat(4,minmax(0,1fr));
  gap:.5rem;
}

#gc-page .gc-fields label {
  font-size:.86rem;
  font-weight:600;
}

#gc-page .gc-result img {
  display:block;
  max-width:100%;
  max-height:70vh;
  object-fit:contain;
  margin:1rem auto;
  background:#f4f6f9;
  border:1px solid #dce1e6;
  border-radius:.5rem;
}

#gc-page progress {
  width:100%;
  height:1.25rem;
  accent-color:#1b6383;
}

#gc-page .gc-info {
  font-size:.9rem;
  color:#465368;
}

#gc-page .gc-clock {
  font:700 1.15rem/1.2 Roboto,sans-serif;
  font-variant-numeric:tabular-nums;
}

@media(max-width:575px) {
  #gc-page .gc-fields {
    grid-template-columns:repeat(2,minmax(0,1fr));
  }
}
`;

/* =========================================
   PAGE HTML
   ========================================= */

const body = `
<body>
<div id="header-container"></div>

<main id="gc-page">
  <div class="outer-container mx-auto my-5">
    <div class="container my-4" id="pw-tool-shell">

      <header class="pw-tool-hero">
        <div class="pw-tool-icon" aria-hidden="true">
          <span class="material-symbols-outlined">screen_record</span>
        </div>

        <div class="pw-tool-intro">
          <p class="pw-tool-kicker">
            Pangram-World · Free online tools
          </p>

          <h1>GIF Screen Recorder</h1>

          <p class="pw-tool-description">
            Capture a screen, window or tab, choose an area
            and turn it into an animated GIF.
          </p>

          <p class="pw-tool-badge">
            Local processing · No recording uploads · No account
          </p>
        </div>
      </header>

      <noscript>
        <p class="alert alert-warning">
          JavaScript is required for screen recording and GIF encoding.
        </p>
      </noscript>

      <div id="gc-status" role="status" aria-live="polite"
        class="alert alert-info mb-3">
        Choose a source to begin.
      </div>

      <div class="row g-4" data-book-ad-after>

        <div class="col-12 col-lg-8">
          <section class="gc-panel pw-tool-panel h-100"
            aria-labelledby="gc-capture-heading">

            <h2 id="gc-capture-heading">Capture and crop</h2>

            <div class="gc-toolbar mb-3">
              <button class="btn btn-primary" id="gc-choose"
                type="button">Choose screen, window or tab</button>

              <button class="btn btn-outline-success" id="gc-start"
                type="button" disabled>Start recording</button>

              <button class="btn btn-danger" id="gc-stop"
                type="button" disabled>Stop recording</button>

              <button class="btn btn-outline-secondary" id="gc-discard"
                type="button" disabled>Discard</button>

              <span class="gc-clock" id="gc-elapsed">0:00</span>
            </div>

            <div id="gc-empty" class="gc-empty">
              <div>
                <span class="material-symbols-outlined"
                  aria-hidden="true">desktop_windows</span>

                <p class="mb-0 mt-2">
                  Your screen preview appears here.
                </p>
              </div>
            </div>

            <div id="gc-stage" class="gc-stage" hidden>
              <video id="gc-video" muted playsinline></video>

              <div id="gc-crop" class="gc-crop"
                aria-hidden="true" hidden></div>
            </div>

            <p class="gc-info mt-3 mb-2">
              Drag over the preview to select an area, or enter its
              pixel coordinates. The highlighted rectangle is the
              region exported to GIF.
            </p>

            <div class="gc-fields mb-3">
              ${[
                ["x", "Left (px)"],
                ["y", "Top (px)"],
                ["w", "Width (px)"],
                ["h", "Height (px)"],
              ]
                .map(
                  ([id, label]) => `
                <div>
                  <label class="form-label" for="gc-${id}">
                    ${label}
                  </label>

                  <input id="gc-${id}" class="form-control"
                    type="number"
                    min="${id === "w" || id === "h" ? 1 : 0}"
                    step="1" disabled>
                </div>
              `,
                )
                .join("")}
            </div>

            <button id="gc-full" class="btn btn-outline-secondary btn-sm"
              type="button" disabled>Full source</button>

            <p id="gc-dimensions" class="gc-info mt-2 mb-0">
              No capture source selected.
            </p>

            <div id="gc-review" class="border-top mt-3 pt-3" hidden>

              <p id="gc-clip-info" class="gc-info"></p>

              <button id="gc-play" class="btn btn-outline-primary btn-sm"
                type="button">Play preview</button>

              <label for="gc-seek" class="form-label mt-2 d-block">
                Preview position
              </label>

              <input id="gc-seek" type="range" class="form-range"
                min="0" max="1" step="0.01" value="0">

              <div class="row g-2">
                <div class="col-6">
                  <label for="gc-trim-start" class="form-label">
                    Trim start (s)
                  </label>

                  <input id="gc-trim-start" class="form-control"
                    type="number" min="0" step="0.001">
                </div>

                <div class="col-6">
                  <label for="gc-trim-end" class="form-label">
                    Trim end (s)
                  </label>

                  <input id="gc-trim-end" class="form-control"
                    type="number" min="0" step="0.001">
                </div>
              </div>
            </div>

          </section>
        </div>

        <div class="col-12 col-lg-4">
          <section class="gc-panel pw-tool-panel h-100"
            aria-labelledby="gc-settings-heading">

            <h2 id="gc-settings-heading">GIF settings</h2>

            <label class="form-label" for="gc-limit">
              Maximum recording duration
            </label>

            <select class="form-select mb-3" id="gc-limit">
              <option value="10">10 seconds</option>
              <option value="20">20 seconds</option>
              <option value="30" selected>30 seconds</option>
              <option value="60">60 seconds</option>
            </select>

            <label class="form-label" for="gc-fps">
              GIF frames per second
            </label>

            <select class="form-select mb-3" id="gc-fps">
              <option value="5">5 FPS</option>
              <option value="8">8 FPS</option>
              <option value="10" selected>10 FPS</option>
              <option value="12">12 FPS</option>
              <option value="15">15 FPS</option>
              <option value="20">20 FPS</option>
            </select>

            <label class="form-label" for="gc-edge">
              Maximum GIF width or height
            </label>

            <select class="form-select mb-3" id="gc-edge">
              <option value="480">480 px (small)</option>
              <option value="720" selected>720 px (balanced)</option>
              <option value="960">960 px (detailed)</option>
              <option value="1280">1280 px (large)</option>
            </select>

            <label class="form-label" for="gc-colours">
              Colours per frame
            </label>

            <select class="form-select mb-3" id="gc-colours">
              <option value="64">64 colours</option>
              <option value="128">128 colours</option>
              <option value="256" selected>256 colours</option>
            </select>

            <div class="form-check mb-3">
              <input type="checkbox" class="form-check-input"
                id="gc-loop" checked>

              <label class="form-check-label" for="gc-loop">
                Loop forever
              </label>
            </div>

            <div class="gc-toolbar">
              <button class="btn btn-primary" id="gc-create"
                type="button" disabled>Create GIF</button>

              <button class="btn btn-outline-danger"
                type="button" id="gc-cancel" hidden>
                Cancel encoding
              </button>
            </div>

            <div id="gc-progress-wrap" class="mt-3" hidden>
              <label class="form-label" for="gc-progress"
                id="gc-progress-text">Preparing GIF…</label>

              <progress id="gc-progress" value="0" max="100">
              </progress>
            </div>

            <p class="gc-info mt-3 mb-0">
              Higher frame rates and larger dimensions produce bigger
              GIFs. Audio is not recorded. Encoding may take a little time.
            </p>

          </section>
        </div>
      </div>

      <section id="gc-result"
        class="gc-panel pw-tool-panel gc-result mt-4"
        hidden aria-labelledby="gc-result-heading">

        <h2 id="gc-result-heading">Last generated GIF</h2>

        <p id="gc-result-info" class="gc-info"></p>

        <img id="gc-gif"
          alt="Preview of your animated screen recording">

        <a class="btn btn-primary" id="gc-download"
          download="pangram-screen.gif">Download GIF</a>

      </section>

      <section class="gc-panel pw-tool-panel mt-4"
        aria-labelledby="gc-help">

        <h2 id="gc-help">How to record your screen as a GIF</h2>

        <ol>
          <li>
            Choose a screen, window or browser tab and approve sharing.
            Avoid sharing the recorder tab itself to prevent a mirror effect.
          </li>
          <li>
            Drag a rectangle over the live preview, or select Full source.
          </li>
          <li>
            Start recording and perform the actions you want to show.
            Use Stop recording or the browser's Stop sharing control
            when finished.
          </li>
          <li>
            Review the clip, refine the crop and trim the start and end
            if needed.
          </li>
          <li>
            Choose the GIF settings, select Create GIF and download
            the result.
          </li>
        </ol>

        <!-- Add the tutorial GIF figure here after recording it. -->

        <h3>Privacy and compatibility</h3>

        <p>
          Recording, cropping and encoding are performed in your browser.
          The browser shares the selected source with this page; the full
          selected source is temporarily recorded in local memory, and
          only the chosen region is exported to GIF. Nothing from the
          recording is uploaded. Choose a source that does not contain
          private information. The website itself may still request
          normal site assets, fonts and promotions.
        </p>

        <p>
          Use a supported desktop browser on HTTPS or localhost.
          Browser screen-sharing permissions are required each time.
          GIF files have no audio and a limited colour palette.
          Large clips take longer to encode; the tool limits recording
          duration and GIF size. The browser may delay automatic
          stopping while a tab is in the background.
        </p>

        <p class="mb-0">
          GIF encoding uses
          <a href="https://github.com/mattdesl/gifenc"
            target="_blank" rel="noopener noreferrer">gifenc</a>
          (<a href="/scripts/vendor/gifenc/LICENSE.txt">MIT licence</a>).
        </p>

      </section>
    </div>
  </div>
</main>

<button onclick="scrollToTop()" id="scrollToTopButton"
  class="scroll-button" aria-label="Scroll to top">
  <span class="material-symbols-outlined"
    aria-hidden="true">arrow_upward</span>
</button>

<div id="footer-container"></div>

</body>
</html>
`;

/* =========================================
   MIGRATION
   ========================================= */

async function main() {
  const source = read("tools_pages/image_converter.html");

  const bodyStart = source.indexOf("<body>");

  if (bodyStart < 0) {
    throw Error("Image Converter template changed.");
  }

  let head = source.slice(0, bodyStart);

  const oldTitle = head.match(/<title>(.*?)<\/title>/)[1];

  const oldDesc = head.match(/<meta name="description" content="([^"]*)"/)[1];

  const title =
    "Free GIF Screen Recorder | Record Screen to GIF | Pangram-World";

  head = head
    .replaceAll(oldTitle, title)
    .replaceAll(oldDesc, description)
    .replaceAll(
      "tools_pages/image_converter.html",
      "tools_pages/" + slug + ".html",
    )
    .replaceAll(
      "tools_pages/image_converter.css",
      "tools_pages/" + slug + ".css",
    )
    .replaceAll("tools/image_converter.js", "tools/" + slug + ".js");

  const metadata = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    "@id": "https://www.pangram-world.com" + url + "#application",
    name,
    url: "https://www.pangram-world.com" + url,
    description,
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Desktop browsers",
    browserRequirements: "HTTPS and browser screen capture support",
    isAccessibleForFree: true,
    offers: {
      "@type": "Offer",
      price: 0,
      priceCurrency: "USD",
    },
  };

  head = head.replace(
    /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
    `<script type="application/ld+json">${JSON.stringify(metadata, null, 2)}</script>`,
  );

  put("tools_pages/" + slug + ".html", head + body + "\n");
  put("styles/tools_pages/" + slug + ".css", css);

  const copyright =
    "/* Pangram World. Copyright © 2026 Paul S. Davis. All rights reserved. See LICENSE. */\n";

  put(
    "scripts/tools/" + slug + ".js",
    copyright + `(${recorderApp.toString()})();\n`,
  );

  put(
    "scripts/tools/" + slug + "_worker.js",
    copyright +
      `import { GIFEncoder, quantize, applyPalette } from '../vendor/gifenc/gifenc.esm.js';\n` +
      `(${encoderWorker.toString()})();\n`,
  );

  /* Install local browser encoder */

  const pkg = path.join(root, "node_modules", "gifenc");

  if (
    !fs.existsSync(path.join(pkg, "package.json")) ||
    JSON.parse(fs.readFileSync(path.join(pkg, "package.json"), "utf8"))
      .version !== "1.0.3"
  ) {
    throw Error("Install gifenc first: npm install --save-exact gifenc@1.0.3");
  }

  const encoderFile = path.join(pkg, "dist", "gifenc.esm.js");

  if (!fs.existsSync(encoderFile)) {
    throw Error("gifenc browser module missing; check the installed package.");
  }

  const licenseFile = fs
    .readdirSync(pkg)
    .find((f) => /^licen[cs]e(?:\..*)?$/i.test(f));

  if (!licenseFile) {
    throw Error("gifenc licence missing; installation stopped.");
  }

  const encoder = fs
    .readFileSync(encoderFile, "utf8")
    .replace(/\/\/# sourceMappingURL=.*$/m, "");

  /* Check that the encoder creates a valid GIF signature */

  const lib = await import(
    "data:text/javascript;base64," + Buffer.from(encoder).toString("base64")
  );

  const pixels = new Uint8ClampedArray([
    255, 0, 0, 255, 0, 0, 255, 255, 0, 255, 0, 255, 255, 255, 255, 255,
  ]);

  const p = lib.quantize(pixels, 256);
  const idx = lib.applyPalette(pixels, p);
  const test = lib.GIFEncoder();

  test.writeFrame(idx, 2, 2, {
    palette: p,
    delay: 100,
    repeat: 0,
  });

  test.finish();

  const bytes = Buffer.from(test.bytes());

  if (bytes.subarray(0, 6).toString() !== "GIF89a" || bytes.at(-1) !== 0x3b) {
    throw Error("Installed encoder failed GIF smoke test.");
  }

  put("scripts/vendor/gifenc/gifenc.esm.js", encoder);

  put(
    "scripts/vendor/gifenc/LICENSE.txt",
    fs.readFileSync(path.join(pkg, licenseFile), "utf8"),
  );

  /* Update header navigation */

  let header = read("header.html");
  let landing = read("tools.html");

  if (!header.includes(url)) {
    const lines = header.split("\n");

    const i = lines.findIndex((l) =>
      l.includes("/tools_pages/image_converter.html"),
    );

    if (i < 0) throw Error("Header anchor missing.");

    lines.splice(
      i + 1,
      0,
      `                                        <li><a class="dropdown-item" href="${url}"><span class="material-symbols-outlined" aria-hidden="true">screen_record</span> ${name}</a></li>`,
    );

    header = lines.join("\n");
  }

  /* Add Tools landing-page card */

  if (!landing.includes(url)) {
    const target = landing.indexOf("/tools_pages/image_converter.html");

    const end = landing.indexOf("</article>", target);
    const anchor = landing.indexOf("</div>", end) + 6;

    if (target < 0 || end < 0 || anchor < 6) {
      throw Error("Tools landing anchor missing.");
    }

    landing =
      landing.slice(0, anchor) +
      `
      <div class="col-12 col-sm-6 d-flex">
        <article class="quick-start-card w-100 p-3 d-flex flex-column align-items-start">
          <div class="quick-start-icon" aria-hidden="true">
            <span class="material-symbols-outlined">screen_record</span>
          </div>

          <h3>${name}</h3>
          <p>${description}</p>

          <a class="station-button mt-auto"
            href="${url}" aria-label="Open ${name}">
            Open tool
          </a>
        </article>
      </div>
    ` +
      landing.slice(anchor);
  }

  put("header.html", header);
  put("tools.html", landing);

  /* Preview and apply */

  const changes = [];

  for (const [f, s] of files) {
    const full = path.join(root, f);
    const exists = fs.existsSync(full);

    if (exists && read(f) === s.replace(/\r\n/g, "\n")) {
      continue;
    }

    if (exists && !["header.html", "tools.html"].includes(f)) {
      throw Error("Refusing to overwrite " + f);
    }

    changes.push([full, s]);

    console.log(`${exists ? "UPDATE" : "CREATE"}: ${f}`);
  }

  console.log(
    `${changes.length} files to change. GIF encoder smoke test passed.`,
  );

  if (!apply) {
    return console.log("PREVIEW ONLY. No project files changed.");
  }

  for (const [f, s] of changes) {
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, s, "utf8");
  }

  console.log("Applied. Run node scripts/generate-sitemap.js");
}

main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
