# Drive the agent map from a clock

Build the package with `npm run build`, then run `npx vite` from the repository
root and open `/examples/clock/`. Play or pause the audio cues, move the time
slider, or select a step in the map to seek the audio.

Export self-contained SVG frames at 25 frames per second from the repository root.

```sh
node examples/clock/frames.mjs frames 25
ffmpeg -framerate 25 -i frames/frame-%06d.svg -i narration.wav -shortest -pix_fmt yuv420p agent.mp4
```

Use an FFmpeg build with SVG input support. The example writes frames and
FFmpeg combines them with your sound file. To export individual frames, pass
their numbers after the frame rate.
