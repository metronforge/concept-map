# Drive the agent map from a clock

Build the package with `npm run build`, then run `npx vite` from the repository
root and open `/examples/clock/`. Play or pause the audio cues, move the time
slider, or select a step in the map to seek the audio.

The exporter writes self-contained SVG files by default. For video, use
`--png` so Chromium draws the map's CSS colors. Run from the repository root.

```sh
npx playwright install chromium
node examples/clock/frames.mjs frames 25 --png
ffmpeg -framerate 25 -i frames/frame-%06d.png -i narration.wav -shortest -pix_fmt yuv420p agent.mp4
```

PNG frames use twice the viewBox size by default, rounded up to even pixel
dimensions. Pass `--scale` to change the scale. To export individual frames,
pass their numbers after the frame rate.
