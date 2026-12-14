/*
 * Pangram World
 * Copyright © 2026 Paul S. Davis
 * All rights reserved.
 * https://www.pangram-world.com
 * See LICENSE for usage permissions.
 */

(() => {
  "use strict";

  const button = document.getElementById("screen-wake-lock");
  const status = document.getElementById("screen-wake-status");

  if (!button || !status) return;

  if (!window.isSecureContext || !navigator.wakeLock?.request) {
    status.textContent =
      "Screen wake lock is unavailable in this browser. Use your device’s display settings instead.";
    return;
  }

  let enabled = false;
  let lock = null;
  let revision = 0;

  function display(message) {
    button.setAttribute("aria-pressed", String(enabled));
    status.textContent = message;
  }

  async function release() {
    revision++;
    const previous = lock;
    lock = null;

    if (previous && !previous.released) {
      try {
        await previous.release();
      } catch {
        // The browser may already have released it.
      }
    }
  }

  async function acquire() {
    if (!enabled || document.hidden || (lock && !lock.released)) return;

    const ticket = ++revision;
    display("Requesting screen wake lock…");

    try {
      const requested = await navigator.wakeLock.request("screen");

      if (ticket !== revision || !enabled || document.hidden) {
        await requested.release().catch(() => {});
        return;
      }

      lock = requested;

      requested.addEventListener("release", () => {
        if (lock !== requested) return;
        lock = null;

        if (document.hidden && enabled) {
          display(
            "Paused. Screen wake lock will be requested again when you return.",
          );
        } else {
          enabled = false;
          display(
            "Screen wake lock was released by your device. Select the button to retry.",
          );
        }
      });

      if (requested.released) {
        lock = null;
        enabled = false;
        display(
          "Screen wake lock was released by your device. Select the button to retry.",
        );
        return;
      }

      display(
        "On: your screen will stay awake while this page is visible, if permitted by your device.",
      );
    } catch {
      if (ticket !== revision) return;
      enabled = false;
      display(
        "Could not keep the screen awake. Check battery-saving settings or try again.",
      );
    }
  }

  button.addEventListener("click", () => {
    enabled = !enabled;

    if (enabled) {
      acquire();
    } else {
      release();
      display("Off: normal screen timeout restored.");
    }
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      release();
      if (enabled) {
        display(
          "Paused. Screen wake lock will be requested again when you return.",
        );
      }
    } else if (enabled) {
      acquire();
    }
  });

  window.addEventListener("pagehide", () => {
    enabled = false;
    release();
    display("Screen wake lock is off.");
  });

  button.disabled = false;
})();
