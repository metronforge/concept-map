// A short, decaying cue at each step, with silence between them.
export function cues({ duration, steps }) {
  const rate = 8000;
  const count = Math.ceil((duration * rate) / 1000);
  const wav = new DataView(new ArrayBuffer(44 + count * 2));
  const text = (offset, label) => {
    for (const [i, letter] of [...label].entries())
      wav.setUint8(offset + i, letter.charCodeAt(0));
  };
  const word = (offset, value) => wav.setUint16(offset, value, true);
  const size = (offset, value) => wav.setUint32(offset, value, true);
  text(0, "RIFF");
  size(4, 36 + count * 2);
  text(8, "WAVEfmt ");
  size(16, 16);
  word(20, 1);
  word(22, 1);
  size(24, rate);
  size(28, rate * 2);
  word(32, 2);
  word(34, 16);
  text(36, "data");
  size(40, count * 2);
  for (const { start } of steps) {
    const sample = Math.round((start * rate) / 1000);
    const cue = Math.min(rate * 0.12, count - sample);
    for (let i = 0; i < cue; i++) {
      const signal = Math.sin((i * 2 * Math.PI * 560) / rate) * (1 - i / cue);
      wav.setInt16(44 + 2 * (sample + i), 4000 * signal, true);
    }
  }
  return new Blob([wav.buffer], { type: "audio/wav" });
}
