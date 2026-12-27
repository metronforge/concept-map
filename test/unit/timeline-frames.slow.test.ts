import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";

const run = promisify(execFile);
test("the agent example exports ten nonadjacent, byte-identical self-contained frames", async () => {
  const dir = await mkdtemp(join(tmpdir(), "cmap-clock-"));
  try {
    const indices = ["0", "3", "14", "23", "32", "48", "52", "73", "87", "104"];
    const folders = ["first", "second"].map((name) => join(dir, name));
    await Promise.all(
      folders.map((folder, i) =>
        run(process.execPath, [
          "examples/clock/frames.mjs",
          folder,
          "25",
          ...(i ? indices.toReversed() : indices),
        ]),
      ),
    );
    const files = await readdir(folders[0]);
    expect(files).toHaveLength(10);
    expect(await readdir(folders[1])).toEqual(files);
    const frames = await Promise.all(
      files.map(async (file) => {
        const [a, b] = await Promise.all(
          folders.map((folder) => readFile(join(folder, file), "utf8")),
        );
        expect(a).toBe(b);
        expect(a).toMatch(/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg"/);
        expect(a).toContain("<style><![CDATA[");
        return a;
      }),
    );
    expect(new Set(frames).size).toBeGreaterThan(3);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("the PNG exporter rejects invalid scales before opening Chromium", async () => {
  const dir = await mkdtemp(join(tmpdir(), "cmap-png-scale-"));
  try {
    await expect(
      run(process.execPath, [
        "examples/clock/frames.mjs",
        dir,
        "25",
        "--png",
        "--scale",
        "0",
      ]),
    ).rejects.toMatchObject({
      stderr: expect.stringContaining("positive PNG scale"),
    });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
