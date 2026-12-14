/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

(() => {
  "use strict";

  const $ = (id) => document.getElementById(`ic-${id}`);

  const formats = {
    "image/png": ["PNG", "png"],
    "image/jpeg": ["JPG", "jpg"],
    "image/webp": ["WebP", "webp"],
  };

  const maxSide = 8192;
  const maxPixels = 16000000;

  let source = null;
  let result = null;
  let revision = 0;

  // ========================================
  // STATUS AND FILE SIZE
  // ========================================

  function status(message, error = false) {
    $("status").textContent = message;
    $("status").dataset.error = String(error);
  }

  function fileSize(bytes) {
    return bytes >= 1000000
      ? `${(bytes / 1000000).toFixed(2)} MB`
      : bytes >= 1000
        ? `${(bytes / 1000).toFixed(2)} kB`
        : `${bytes} bytes`;
  }

  // ========================================
  // CLEAR PREVIOUS RESULTS
  // ========================================

  function invalidate() {
    revision++;

    if (result) URL.revokeObjectURL(result.url);

    result = null;

    $("preview").removeAttribute("src");
    $("preview").hidden = true;
    $("placeholder").hidden = false;

    $("download").disabled = true;
    $("download-status").textContent = "";

    for (const id of ["after", "savings", "dimensions", "output-format"]) {
      $(id).textContent = "Not converted";
    }

    $("convert").disabled = !source;
  }

  function clearSource() {
    if (source) source.bitmap.close();

    source = null;

    invalidate();

    $("original").width = $("original").height = 1;
    $("original-wrap").hidden = true;
    $("settings").disabled = true;

    $("before").textContent = "Not selected";
    $("source-info").textContent = "No image selected.";

    $("width").value = $("height").value = "";
  }

  // ========================================
  // IMAGE FORMAT VALIDATION
  // ========================================

  // Identify the actual file format,
  // not just its extension.

  async function detectFormat(file) {
    const b = new Uint8Array(await file.slice(0, 12).arrayBuffer());

    const starts = (signature) => signature.every((v, i) => b[i] === v);

    if (starts([137, 80, 78, 71, 13, 10, 26, 10])) {
      return "image/png";
    }

    if (starts([255, 216, 255])) {
      return "image/jpeg";
    }

    if (
      starts([82, 73, 70, 70]) &&
      [87, 69, 66, 80].every((v, i) => b[i + 8] === v)
    ) {
      return "image/webp";
    }

    throw new Error("Choose a valid PNG, JPG or WebP image.");
  }

  // ========================================
  // IMAGE DIMENSIONS
  // ========================================

  // Fit within dimension and memory limits
  // without enlarging.

  function fit(w, h, side, pixels = Infinity) {
    const scale = Math.min(1, side / w, side / h, Math.sqrt(pixels / (w * h)));

    return [
      Math.max(1, Math.floor(w * scale)),
      Math.max(1, Math.floor(h * scale)),
    ];
  }

  function resetDimensions() {
    if (!source) return;

    const [w, h] = fit(
      source.bitmap.width,
      source.bitmap.height,
      maxSide,
      maxPixels,
    );

    $("width").value = w;
    $("height").value = h;
  }

  // ========================================
  // LOAD THE ORIGINAL IMAGE
  // ========================================

  async function load(file) {
    clearSource();

    if (!file) {
      status("Choose an image to begin.");
      return;
    }

    const ticket = revision;

    let bitmap;

    status("Reading image locally…");

    try {
      if (file.size === 0 || file.size > 50000000) {
        throw new Error("Choose a non-empty image no larger than 50 MB.");
      }

      const type = await detectFormat(file);

      if (ticket !== revision) return;

      bitmap = await createImageBitmap(file, {
        imageOrientation: "from-image",
      });

      if (ticket !== revision) return;

      const { width: w, height: h } = bitmap;

      if (!w || !h || w * h > 40000000) {
        throw new Error("The image exceeds the 40 megapixel input limit.");
      }

      const canvas = $("original");

      [canvas.width, canvas.height] = fit(w, h, 1200);

      const ctx = canvas.getContext("2d");

      ctx.imageSmoothingQuality = "high";

      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

      source = { bitmap, file, type };

      bitmap = null;

      $("original-wrap").hidden = false;

      $("source-info").textContent =
        `${file.name} · ${formats[type][0]} · ${w} × ${h} px`;

      $("before").textContent = fileSize(file.size);

      $("settings").disabled = false;
      $("lock").checked = true;

      resetDimensions();

      $("convert").disabled = false;

      const reduced =
        Number($("width").value) !== w || Number($("height").value) !== h;

      status(
        reduced
          ? "Image loaded. Dimensions reduced to fit the output limits."
          : "Image loaded. Choose your settings and convert.",
      );
    } catch (error) {
      if (ticket === revision) {
        status(error.message || "Could not decode this image.", true);
      }
    } finally {
      if (bitmap) bitmap.close();
    }
  }

  // ========================================
  // OUTPUT FORMAT SETTINGS
  // ========================================

  function updateFormat() {
    const type = $("format").value;

    $("quality-wrap").hidden = type === "image/png";

    $("background-wrap").hidden = type !== "image/jpeg";

    $("quality-label").textContent = `${$("quality").value}%`;

    $("format-note").textContent = {
      "image/png": "PNG uses lossless compression and preserves transparency.",

      "image/jpeg":
        "JPG is widely compatible, but does not support transparency.",

      "image/webp": "WebP is useful for websites and supports transparency.",
    }[type];
  }

  // ========================================
  // ASPECT RATIO
  // ========================================

  function syncRatio(changed) {
    if (!source || !$("lock").checked) return;

    const n = Number($(changed).value);

    if (!Number.isInteger(n) || n < 1 || n > maxSide) return;

    const ratio = source.bitmap.width / source.bitmap.height;

    if (changed === "width") {
      $("height").value = Math.max(1, Math.round(n / ratio));
    } else {
      $("width").value = Math.max(1, Math.round(n * ratio));
    }
  }

  function settingsChanged() {
    invalidate();

    updateFormat();

    if (source) {
      status("Settings changed. Convert to update the result.");
    }
  }

  // ========================================
  // IMAGE ENCODING
  // ========================================

  function encode(canvas, type, quality) {
    return new Promise((resolve, reject) => {
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error("Image encoding failed. Try smaller dimensions."));
          } else if (blob.type !== type) {
            reject(
              new Error("Your browser does not support this output format."),
            );
          } else {
            resolve(blob);
          }
        },
        type,
        quality,
      );
    });
  }

  // ========================================
  // CONVERT IMAGE
  // ========================================

  async function convert() {
    if (!source) return;

    invalidate();

    const ticket = revision;
    const input = source;

    const canvas = document.createElement("canvas");

    $("convert").disabled = true;

    status("Converting locally…");

    try {
      const w = Number($("width").value);
      const h = Number($("height").value);

      if (
        ![w, h].every((n) => Number.isInteger(n) && n >= 1 && n <= maxSide) ||
        w * h > maxPixels
      ) {
        throw new Error(
          "Use whole pixel dimensions from 1 to 8192, with at most 16 megapixels total.",
        );
      }

      const type = $("format").value;

      if (!formats[type]) {
        throw new Error("Choose a supported output format.");
      }

      canvas.width = w;
      canvas.height = h;

      const ctx = canvas.getContext("2d");

      if (!ctx) {
        throw new Error("Could not create an image canvas.");
      }

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";

      // JPEG does not support transparency.

      if (type === "image/jpeg") {
        ctx.fillStyle = $("background").value;

        ctx.fillRect(0, 0, w, h);
      }

      ctx.drawImage(input.bitmap, 0, 0, w, h);

      const blob = await encode(canvas, type, Number($("quality").value) / 100);

      if (ticket !== revision) return;

      const url = URL.createObjectURL(blob);

      const stem = input.file.name.replace(/\.[^.]+$/, "") || "image";

      result = {
        url,
        name: `${stem}-converted.${formats[type][1]}`,
      };

      // Compare actual encoded file sizes.

      const difference = input.file.size - blob.size;

      const percent = Math.abs((difference / input.file.size) * 100).toFixed(1);

      $("after").textContent = fileSize(blob.size);

      $("savings").textContent =
        difference === 0
          ? "Unchanged"
          : `${fileSize(Math.abs(difference))} (${percent}%) ${difference > 0 ? "smaller" : "larger"}`;

      $("dimensions").textContent = `${w} × ${h} px`;

      $("output-format").textContent = formats[type][0];

      $("preview").src = url;
      $("preview").hidden = false;
      $("placeholder").hidden = true;

      $("download").disabled = false;

      status("Conversion complete. Your image is ready to download.");
    } catch (error) {
      if (ticket === revision) {
        status(error.message || "Conversion failed.", true);
      }
    } finally {
      canvas.width = canvas.height = 1;

      if (ticket === revision) {
        $("convert").disabled = !source;
      }
    }
  }

  // ========================================
  // FILE SELECTION
  // ========================================

  $("file").addEventListener("change", () => {
    load($("file").files[0]);
  });

  // ========================================
  // DRAG AND DROP
  // ========================================

  const drop = $("drop");

  drop.addEventListener("dragover", (event) => {
    event.preventDefault();

    drop.classList.add("is-over");
  });

  drop.addEventListener("dragleave", () => {
    drop.classList.remove("is-over");
  });

  drop.addEventListener("drop", (event) => {
    event.preventDefault();

    drop.classList.remove("is-over");

    const files = event.dataTransfer.files;

    if (files.length !== 1) {
      status("Drop one image at a time.", true);
      return;
    }

    $("file").value = "";

    load(files[0]);
  });

  // ========================================
  // SETTINGS EVENT LISTENERS
  // ========================================

  for (const id of ["width", "height"]) {
    $(id).addEventListener("input", () => {
      syncRatio(id);

      settingsChanged();
    });
  }

  $("lock").addEventListener("change", () => {
    syncRatio("width");

    settingsChanged();
  });

  $("original-size").addEventListener("click", () => {
    resetDimensions();

    settingsChanged();
  });

  $("format").addEventListener("change", settingsChanged);

  $("quality").addEventListener("input", settingsChanged);

  $("background").addEventListener("input", settingsChanged);

  $("convert").addEventListener("click", convert);

  // ========================================
  // CLEAR IMAGE
  // ========================================

  $("clear").addEventListener("click", () => {
    $("file").value = "";

    clearSource();

    status("Image cleared. Choose another image.");
  });

  // ========================================
  // DOWNLOAD IMAGE
  // ========================================

  $("download").addEventListener("click", () => {
    if (!result) return;

    const link = document.createElement("a");

    link.href = result.url;
    link.download = result.name;

    document.body.appendChild(link);

    link.click();
    link.remove();

    $("download-status").textContent = "Download requested.";
  });

  // ========================================
  // RELEASE IMAGE DATA
  // ========================================

  window.addEventListener("pagehide", () => {
    $("file").value = "";

    clearSource();

    status("Choose an image to begin.");
  });

  // ========================================
  // INITIALISE
  // ========================================

  updateFormat();
})();
