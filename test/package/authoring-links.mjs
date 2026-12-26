import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, posix } from "node:path";

const githubMain = "https://github.com/metronforge/concept-map/blob/main/";

function prose(path) {
  return readFileSync(path, "utf8").replace(
    /^ {0,3}`{3,}[^\n]*\n[\s\S]*?^ {0,3}`{3,} *$/gm,
    "",
  );
}

function anchors(path) {
  return new Set(
    [...prose(path).matchAll(/^ {0,3}#{1,6} +(.+)$/gm)].map(([, heading]) =>
      heading
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .trim()
        .toLowerCase()
        .replace(/[^\p{L}\p{N}_ -]/gu, "")
        .replace(/ /g, "-"),
    ),
  );
}

function destinations(path) {
  const contents = prose(path);
  return [
    ...contents.matchAll(/\]\(<?([^>)\s]+)>?[^)\n]*\)/g),
    ...contents.matchAll(/^ {0,3}\[[^\]\n]+\]: *<?([^>\s]+)>?/gm),
  ].map(([, target]) => target);
}

export function checkPackLinks(installed, files, docs, repository) {
  const shipped = new Set(files);
  for (const source of docs) {
    for (const link of destinations(join(installed, source))) {
      const [target, fragment] = link.split("#");
      if (target.startsWith(githubMain) && fragment) {
        const path = target.slice(githubMain.length);
        assert.ok(
          anchors(join(repository, path)).has(decodeURIComponent(fragment)),
          link,
        );
      } else if (!/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(target)) {
        const path = target
          ? posix.normalize(
              posix.join(posix.dirname(source), decodeURIComponent(target)),
            )
          : source;
        assert.ok(shipped.has(path), `${source}: ${link} is in the package`);
        if (fragment) {
          assert.ok(
            anchors(join(installed, path)).has(decodeURIComponent(fragment)),
            `${source}: ${link}`,
          );
        }
      }
    }
  }
}
