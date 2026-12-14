/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

(() => {
  "use strict";

  const $ = (id) => document.getElementById(`qr-${id}`);
  const value = (id) => $(id).value;
  const clean = (id) => value(id).trim();
  const bytes = (text) => Array.from(new TextEncoder().encode(text));

  const fail = (message) => {
    throw new Error(message);
  };

  const requireText = (text, label) => text || fail(`Enter ${label}.`);

  const xml = (text) =>
    text.replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&apos;",
        })[c],
    );

  const wifi = (text) => text.replace(/[\\;,:"]/g, "\\$&");

  const escapeText = (text) =>
    text
      .replace(/\\/g, "\\\\")
      .replace(/\r\n|\r|\n/g, "\\n")
      .replace(/[;,]/g, "\\$&");

  const enc = (text) => encodeURIComponent(text);

  let timer;
  let revision = 0;
  let current = null;
  let previewURL = "";
  let logoCache;
  let previousECC = "M";

  const stamp = new Date();

  const uid =
    Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) =>
      n.toString(16).padStart(8, "0"),
    ).join("") + "@pangram-world.com";

  // ========================================
  // INPUT VALIDATION
  // ========================================

  function website(raw) {
    raw = requireText(raw.trim(), "a website address");

    if (/\s/.test(raw)) {
      fail("Remove spaces from the website address.");
    }

    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) {
      raw = `https://${raw}`;
    }

    let url;

    try {
      url = new URL(raw);
    } catch {
      fail("Enter a valid website address.");
    }

    if (
      !["http:", "https:"].includes(url.protocol) ||
      !url.hostname ||
      url.username ||
      url.password
    ) {
      fail("Use an HTTP or HTTPS address without embedded credentials.");
    }

    return url.href;
  }

  function email(raw) {
    if (!/^[^\s@,;<>?&#]+@[^\s@,;<>?&#]+\.[^\s@,;<>?&#]+$/.test(raw)) {
      fail("Enter a valid email address.");
    }

    return raw;
  }

  function phone(raw) {
    const number = raw.replace(/[\s().-]/g, "");

    if (!/^\+?[0-9]{3,15}$/.test(number)) {
      fail("Enter a valid telephone number.");
    }

    return number;
  }

  function coordinate(id, limit) {
    const raw = clean(id).replace(",", ".");

    if (
      !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw) ||
      Math.abs(Number(raw)) > limit
    ) {
      fail(
        `Enter ${id === "lat" ? "latitude" : "longitude"} between −${limit} and ${limit}.`,
      );
    }

    return Number(raw);
  }

  const dateCode = (date) => date.toISOString().replace(/[-:]|\.\d{3}/g, "");

  // Fold vCard and calendar lines at 75 UTF-8 bytes.

  function fold(line) {
    let output = "";
    let count = 0;

    for (const char of line) {
      const length = bytes(char).length;

      if (count + length > 75) {
        output += "\r\n ";
        count = 1;
      }

      output += char;
      count += length;
    }

    return output;
  }

  const lines = (items) => items.map(fold).join("\r\n") + "\r\n";

  // ========================================
  // QR CODE CONTENT TYPES
  // ========================================

  function payload() {
    switch (value("type")) {
      case "url":
        return website(clean("url"));

      case "text":
        return requireText(value("text"), "some text");

      case "wifi": {
        const ssid = requireText(value("ssid"), "the network name");

        const security = value("security");

        const password =
          security === "nopass"
            ? ""
            : requireText(value("password"), "the Wi-Fi password");

        return `WIFI:T:${security};S:${wifi(ssid)};${
          security === "nopass" ? "" : `P:${wifi(password)};`
        }H:${$("hidden").checked ? "true" : "false"};;`;
      }

      case "email": {
        const address = email(clean("email"));

        const query = [
          ["subject", value("subject")],
          ["body", value("body")],
        ]
          .filter(([, text]) => text)
          .map(([key, text]) => `${key}=${enc(text)}`)
          .join("&");

        return `mailto:${enc(address).replace("%40", "@")}${
          query ? "?" + query : ""
        }`;
      }

      case "phone":
        return `tel:${phone(clean("phone"))}`;

      case "sms":
        return `SMSTO:${phone(clean("sms-phone"))}:${value("sms-body")}`;

      case "contact": {
        const first = clean("first");
        const last = clean("last");

        requireText(first || last, "a contact name");

        const out = [
          "BEGIN:VCARD",
          "VERSION:3.0",
          `N:${escapeText(last)};${escapeText(first)};;;`,
          `FN:${escapeText([first, last].filter(Boolean).join(" "))}`,
        ];

        if (clean("org")) {
          out.push(`ORG:${escapeText(clean("org"))}`);
        }

        if (clean("contact-phone")) {
          out.push(`TEL;TYPE=CELL:${phone(clean("contact-phone"))}`);
        }

        if (clean("contact-email")) {
          out.push(`EMAIL:${escapeText(email(clean("contact-email")))}`);
        }

        if (clean("contact-url")) {
          out.push(`URL:${escapeText(website(clean("contact-url")))}`);
        }

        return lines([...out, "END:VCARD"]);
      }

      case "geo":
        return `geo:${coordinate("lat", 90)},${coordinate("lon", 180)}`;

      case "event": {
        const title = requireText(clean("event-title"), "an event title");

        const start = new Date(value("start"));
        const end = new Date(value("end"));

        if (
          !Number.isFinite(+start) ||
          !Number.isFinite(+end) ||
          end <= start
        ) {
          fail("Choose a start and an end time after the start.");
        }

        return lines([
          "BEGIN:VCALENDAR",
          "VERSION:2.0",
          "PRODID:-//Pangram-World//QR Generator//EN",
          "BEGIN:VEVENT",
          `UID:${uid}`,
          `DTSTAMP:${dateCode(stamp)}`,
          `DTSTART:${dateCode(start)}`,
          `DTEND:${dateCode(end)}`,
          `SUMMARY:${escapeText(title)}`,

          ...(clean("location")
            ? [`LOCATION:${escapeText(clean("location"))}`]
            : []),

          ...(value("event-description")
            ? [`DESCRIPTION:${escapeText(value("event-description"))}`]
            : []),

          "END:VEVENT",
          "END:VCALENDAR",
        ]);
      }

      default:
        fail("Select a QR code type.");
    }
  }

  // ========================================
  // COLOUR CONTRAST
  // ========================================

  function luminance(hex) {
    const rgb = hex
      .slice(1)
      .match(/../g)
      .map((s) => parseInt(s, 16) / 255)
      .map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));

    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
  }

  // ========================================
  // PROTECT ESSENTIAL QR PATTERNS
  // ========================================

  function protectedModule(r, c, n) {
    if (
      (r < 9 && c < 9) ||
      (r < 9 && c >= n - 9) ||
      (r >= n - 9 && c < 9) ||
      r === 6 ||
      c === 6
    ) {
      return true;
    }

    const version = (n - 17) / 4;

    if (version < 2) return false;

    if (version >= 7 && ((r < 6 && c >= n - 11) || (c < 6 && r >= n - 11))) {
      return true;
    }

    const count = Math.floor(version / 7) + 2;

    const step =
      version === 32 ? 26 : Math.ceil((n - 13) / (2 * (count - 1))) * 2;

    const centres = [6];

    for (let i = count - 2; i >= 0; i--) {
      centres.push(n - 7 - i * step);
    }

    return centres.some(
      (y) => Math.abs(r - y) <= 2 && centres.some((x) => Math.abs(c - x) <= 2),
    );
  }

  // ========================================
  // IMAGE AND LOGO PROCESSING
  // ========================================

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const image = new Image();

      image.onload = () => resolve(image);

      image.onerror = () => reject(new Error("Could not read the image."));

      image.src = src;
    });
  }

  async function logo(mode, file) {
    if (mode === "none") return "";

    if (
      mode === "upload" &&
      (!file ||
        !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
        file.size > 5 * 1024 * 1024)
    ) {
      fail("Choose a PNG, JPG or WebP logo of up to 5 MB.");
    }

    const key = mode === "brand" ? "brand" : file;

    if (logoCache?.key === key) {
      return logoCache.data;
    }

    const url =
      mode === "brand"
        ? "/images/pangram-world-title-trsp.png"
        : URL.createObjectURL(file);

    try {
      const image = await loadImage(url);

      const canvas = document.createElement("canvas");

      canvas.width = canvas.height = 256;

      const scale = 256 / Math.max(image.naturalWidth, image.naturalHeight);

      const w = image.naturalWidth * scale;
      const h = image.naturalHeight * scale;

      canvas
        .getContext("2d")
        .drawImage(image, (256 - w) / 2, (256 - h) / 2, w, h);

      const data = canvas.toDataURL("image/png");

      logoCache = { key, data };

      return data;
    } finally {
      if (mode === "upload") {
        URL.revokeObjectURL(url);
      }
    }
  }

  // ========================================
  // BUILD SELF-CONTAINED SVG
  // ========================================

  function makeSVG(qr, size, fg, bg, style, image, caption) {
    const n = qr.getModuleCount();

    // Preserve at least four quiet modules on every side.

    const unit = Math.floor(size / (n + 8));

    if (unit < 3) {
      fail("Choose a larger image size or encode less information.");
    }

    const origin = Math.floor((size - n * unit) / 2);

    const extra = caption ? Math.round(size * 0.12) : 0;

    const height = size + extra;

    let square = "";
    let shapes = "";

    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (!qr.isDark(r, c)) continue;

        const x = origin + c * unit;
        const y = origin + r * unit;

        if (style === "square" || protectedModule(r, c, n)) {
          square += `M${x} ${y}h${unit}v${unit}h-${unit}z`;
        } else if (style === "dot") {
          shapes += `<circle cx="${x + unit / 2}" cy="${y + unit / 2}" r="${unit * 0.46}"/>`;
        } else {
          shapes += `<rect x="${x}" y="${y}" width="${unit}" height="${unit}" rx="${unit * 0.24}"/>`;
        }
      }
    }

    let svg =
      `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${size}" height="${height}" viewBox="0 0 ${size} ${height}">` +
      `<rect width="100%" height="100%" fill="${bg}"/>` +
      `<g fill="${fg}"><path d="${square}" shape-rendering="crispEdges"/>${shapes}</g>`;

    // Add an optional embedded central logo.

    if (image) {
      const side = Math.max(3, Math.floor(n * 0.17)) * unit;
      const pos = (size - side) / 2;
      const pad = unit * 0.55;

      svg +=
        `<rect x="${pos}" y="${pos}" width="${side}" height="${side}" rx="${pad}" fill="${bg}"/>` +
        `<image x="${pos + pad}" y="${pos + pad}" width="${side - 2 * pad}" height="${side - 2 * pad}" xlink:href="${image}"/>`;
    }

    // Add optional text outside the QR code's quiet zone.

    if (caption) {
      const font = Math.min(
        size * 0.05,
        (size * 1.2) / Math.max(1, Array.from(caption).length),
      );

      svg += `<text x="${size / 2}" y="${size + extra * 0.57}" text-anchor="middle" dominant-baseline="middle" font-family="Arial,sans-serif" font-size="${font}" fill="${fg}">${xml(caption)}</text>`;
    }

    return {
      svg: svg + "</svg>",
      size,
      height,
      unit,
      modules: n,
    };
  }

  // ========================================
  // CANVAS AND SCAN VERIFICATION
  // ========================================

  function canvasFor(result, dimension = result.size, squareOnly = false) {
    const canvas = document.createElement("canvas");

    canvas.width = dimension;

    canvas.height = squareOnly
      ? dimension
      : Math.round((result.height * dimension) / result.size);

    const ctx = canvas.getContext("2d", {
      willReadFrequently: squareOnly,
    });

    ctx.imageSmoothingEnabled = false;

    ctx.drawImage(
      result.image,
      0,
      0,
      dimension,
      Math.round((result.height * dimension) / result.size),
    );

    return canvas;
  }

  function verify(result, text) {
    const dimension = Math.min(result.size, 1024);

    const canvas = canvasFor(result, dimension, true);

    const pixels = canvas
      .getContext("2d")
      .getImageData(0, 0, dimension, dimension);

    const decoded = window.jsQR(pixels.data, dimension, dimension, {
      inversionAttempts: "dontInvert",
    });

    const expected = bytes(text);

    return (
      !!decoded &&
      decoded.binaryData.length === expected.length &&
      expected.every((b, i) => b === decoded.binaryData[i])
    );
  }

  // ========================================
  // USER INTERFACE
  // ========================================

  function status(message, error = false) {
    $("status").textContent = message;
    $("status").dataset.error = String(error);
  }

  function invalidate() {
    revision++;

    clearTimeout(timer);

    current = null;

    if (previewURL) {
      URL.revokeObjectURL(previewURL);
    }

    previewURL = "";

    $("preview").removeAttribute("src");
    $("preview").hidden = true;
    $("placeholder").hidden = false;

    $("info").textContent = "";
    $("copy-status").textContent = "";

    for (const id of ["png", "svg", "copy"]) {
      $(id).disabled = true;
    }
  }

  function controls() {
    document.querySelectorAll("[data-qr-fields]").forEach((el) => {
      el.hidden = el.dataset.qrFields !== value("type");
    });

    $("upload-wrap").hidden = value("logo") !== "upload";

    $("caption-wrap").hidden = value("caption-mode") !== "custom";

    const ecc = $("ecc");
    const withLogo = value("logo") !== "none";

    if (withLogo && !ecc.disabled) {
      previousECC = ecc.value;
      ecc.value = "H";
    }

    if (!withLogo && ecc.disabled) {
      ecc.value = previousECC;
    }

    ecc.disabled = withLogo;

    $("password").disabled = value("security") === "nopass";
  }

  // ========================================
  // GENERATE QR CODE
  // ========================================

  async function generate() {
    invalidate();

    const ticket = revision;

    status("Generating and checking locally…");

    let url = "";

    try {
      if (
        typeof window.qrcode !== "function" ||
        typeof window.jsQR !== "function"
      ) {
        fail(
          "QR libraries are missing. Check the local scripts/vendor folder.",
        );
      }

      const text = payload();
      const count = bytes(text).length;

      const size = Number(value("size"));
      const fg = value("fg");
      const bg = value("bg");
      const style = value("style");

      const mode = value("logo");
      const file = $("upload").files[0];

      const ecc = mode === "none" ? value("ecc") : "H";

      const caption =
        value("caption-mode") === "brand"
          ? "Pangram-World"
          : value("caption-mode") === "custom"
            ? clean("caption")
            : "";

      if (count > 2953) {
        fail(
          "Too much information for a single QR code. Shorten your content.",
        );
      }

      if (
        !/^#[0-9a-f]{6}$/i.test(fg) ||
        !/^#[0-9a-f]{6}$/i.test(bg) ||
        luminance(bg) < 0.6 ||
        (luminance(bg) + 0.05) / (luminance(fg) + 0.05) < 4.5
      ) {
        fail(
          "Use a dark foreground and a light background with stronger contrast.",
        );
      }

      // Preserve Unicode using UTF-8 bytes.

      window.qrcode.stringToBytes = bytes;

      const qr = window.qrcode(0, ecc);

      try {
        qr.addData(text, "Byte");
        qr.make();
      } catch {
        fail(
          "Too much data for this error correction level. Shorten the content or lower the level.",
        );
      }

      const image = await logo(mode, file);

      if (ticket !== revision) return;

      const result = makeSVG(qr, size, fg, bg, style, image, caption);

      url = URL.createObjectURL(
        new Blob([result.svg], {
          type: "image/svg+xml;charset=utf-8",
        }),
      );

      result.image = await loadImage(url);

      if (ticket !== revision) return;

      const passed = verify(result, text);

      previewURL = url;
      url = "";

      $("preview").src = previewURL;
      $("preview").hidden = false;
      $("placeholder").hidden = true;

      $("info").textContent =
        `${result.size} × ${result.height} pixels · ` +
        `${result.modules} × ${result.modules} modules · ` +
        `Error correction ${ecc} · ${count} UTF-8 bytes`;

      if (!passed) {
        status(
          "Scan check failed. Remove the logo, choose classic squares, shorten the content or increase the size.",
          true,
        );

        return;
      }

      current = result;

      for (const id of ["png", "svg", "copy"]) {
        $(id).disabled = false;
      }

      status("Scan check passed. Ready to download.");
    } catch (error) {
      if (ticket === revision) {
        status(error.message || "Could not generate the QR code.", true);
      }
    } finally {
      if (url) {
        URL.revokeObjectURL(url);
      }
    }
  }

  // ========================================
  // DOWNLOAD FILES
  // ========================================

  function download(blob, extension) {
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");

    a.href = url;
    a.download = `pangram-world-qr.${extension}`;

    document.body.appendChild(a);

    a.click();
    a.remove();

    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  function png(result) {
    return new Promise((resolve, reject) => {
      canvasFor(result).toBlob(
        (blob) =>
          blob ? resolve(blob) : reject(new Error("Could not export PNG.")),
        "image/png",
      );
    });
  }

  $("svg").addEventListener("click", () => {
    if (current) {
      download(
        new Blob([current.svg], {
          type: "image/svg+xml;charset=utf-8",
        }),
        "svg",
      );
    }
  });

  $("png").addEventListener("click", async () => {
    const result = current;

    if (!result) return;

    try {
      const blob = await png(result);

      if (current === result) {
        download(blob, "png");
      }
    } catch {
      status("PNG export failed. Try a smaller size.", true);
    }
  });

  // ========================================
  // COPY IMAGE
  // ========================================

  $("copy").addEventListener("click", async () => {
    const result = current;

    if (!result) return;

    try {
      if (!navigator.clipboard?.write || !window.ClipboardItem) {
        fail("Clipboard unavailable.");
      }

      await navigator.clipboard.write([
        new ClipboardItem({
          "image/png": png(result),
        }),
      ]);

      if (current === result) {
        $("copy-status").textContent = "QR image copied.";
      }
    } catch {
      if (current === result) {
        $("copy-status").textContent =
          "Image copying is unavailable. Use the PNG download instead.";
      }
    }
  });

  // ========================================
  // AUTOMATIC PREVIEW
  // ========================================

  function schedule() {
    invalidate();
    controls();

    status("Updating preview…");

    timer = setTimeout(generate, 350);
  }

  document
    .querySelectorAll("#qrPage input, #qrPage textarea, #qrPage select")
    .forEach((el) => {
      el.addEventListener(
        el.type === "file" || el.tagName === "SELECT" || el.type === "checkbox"
          ? "change"
          : "input",
        schedule,
      );
    });

  $("generate").addEventListener("click", generate);

  // ========================================
  // RESET GENERATOR
  // ========================================

  $("reset").addEventListener("click", () => {
    invalidate();

    logoCache = undefined;

    document
      .querySelectorAll("#qrPage input, #qrPage textarea, #qrPage select")
      .forEach((el) => {
        if (el.type === "checkbox") {
          el.checked = el.defaultChecked;
        } else if (el.tagName === "SELECT") {
          el.selectedIndex = Math.max(
            0,
            Array.from(el.options).findIndex((o) => o.defaultSelected),
          );
        } else {
          el.value = el.type === "file" ? "" : el.defaultValue;
        }
      });

    $("ecc").disabled = false;
    previousECC = "M";

    controls();

    status("Ready to generate.");
  });

  window.addEventListener("pagehide", invalidate);

  // ========================================
  // INITIALISE
  // ========================================

  controls();
})();
