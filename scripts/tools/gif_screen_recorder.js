/* Pangram World. Copyright © 2026 Paul S. Davis. All rights reserved. See LICENSE. */
(function recorderApp() {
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
    syncPlayback();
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
      video.pause();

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



  function syncPlayback() {
    const playing =
      phase === "review" && !video.paused && !video.ended;

    const atEnd =
      video.ended ||
      (duration > 0 && video.currentTime >= duration - 0.05);

    const current = Math.min(
      duration, Math.max(0, video.currentTime || 0)
    );

    $("play-icon").textContent =
      playing ? "pause" : "play_arrow";

    $("play-label").textContent =
      playing ? "Pause preview" :
      atEnd ? "Replay preview" : "Play preview";

    $("play-time").textContent =
      clock(current) + " / " + clock(duration);

    if (phase === "review") {
      $("seek").value = current;
    }
  }

  $("play").addEventListener("click", async () => {
    if (phase !== "review") return;

    try {
      if (video.paused || video.ended) {
        if (
          video.ended ||
          video.currentTime >= duration - 0.05
        ) {
          await seek(video, 0);
        }

        await video.play();
      } else {
        video.pause();
      }
    } catch (e) {
      note(e.message, "warning");
    }

    syncPlayback();
  });

  for (const event of [
    "play", "pause", "ended",
    "timeupdate", "seeked", "loadeddata"
  ]) {
    video.addEventListener(event, syncPlayback);
  }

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

      note("Your GIF is ready to preview, scroll down to download.", "success");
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
})();
