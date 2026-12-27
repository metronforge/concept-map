import { chromium } from "@playwright/test";

export async function withPngWriter(viewBox, scale, writeFrames) {
  const [w, h] = viewBox.slice(-2);
  const even = (size) => 2 * Math.ceil((size * scale) / 2);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({
      deviceScaleFactor: 1,
      viewport: { width: even(w), height: even(h) },
    });
    await writeFrames(async (file, svg) => {
      await page.setContent(`<!doctype html><style>
        body { margin: 0 }
        svg.map { display: block; width: 100vw; height: 100vh }
      </style>${svg}`);
      await page.evaluate(async () => {
        await document.fonts.ready;
      });
      await page.screenshot({
        path: file,
        animations: "disabled",
        scale: "css",
      });
    });
  } finally {
    await browser.close();
  }
}
