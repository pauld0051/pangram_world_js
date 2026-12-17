/* Pangram World. Copyright © 2026 Paul S. Davis. All rights reserved. See LICENSE. */
import { GIFEncoder, quantize, applyPalette } from '../vendor/gifenc/gifenc.esm.js';
(function encoderWorker() {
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
})();
