// `concept-map watch`: serves a live preview of one .cmp file. Every time the file
// (or a file it uses) is saved, the page is rebuilt and open browsers reload.
// Errors are shown on the page instead of the map.

/// <reference types="node" />
import { watch as watchFile, type FSWatcher } from "node:fs";
import { createServer, type ServerResponse } from "node:http";
import { basename, dirname } from "node:path";
import { escapeHtml } from "../render/inline.js";
import { DslError, errorMessages } from "./errors.js";
import { runAll } from "./interpreter.js";
import { warningLine } from "./hint-warnings.js";
import { previewPage } from "./preview.js";
import { loadProgram } from "./cli/read.js";

const RELOAD = `<script>new EventSource("/events").onmessage = () => location.reload();</script>`;

function errorPage(message: string): string {
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>cmp: error</title>
<style>body{font:16px/1.5 system-ui,sans-serif;margin:2rem}pre{white-space:pre-wrap;color:#b00020}</style>
</head><body><h1>The file does not build</h1><pre>${escapeHtml(message)}</pre>${RELOAD}</body></html>`;
}

function previewServer(page: () => string, clients: Set<ServerResponse>) {
  return createServer((req, res) => {
    if (req.url === "/events") {
      res.writeHead(200, {
        "content-type": "text/event-stream",
        "cache-control": "no-cache",
      });
      clients.add(res);
      req.on("close", () => clients.delete(res));
      return;
    }
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(page());
  });
}

// Watch the folder, so editors that replace the file on save still count.
function watchFolder(file: string, rebuild: () => Promise<void>): FSWatcher {
  let timer: NodeJS.Timeout | undefined;
  return watchFile(dirname(file), { recursive: true }, (_event, name) => {
    if (name === null || !String(name).endsWith(".cmp")) return;
    clearTimeout(timer);
    timer = setTimeout(() => void rebuild(), 100);
  });
}

export function watchPreview(file: string, port: number): void {
  let page = "";
  const clients = new Set<ServerResponse>();
  const rebuild = async () => {
    try {
      const program = loadProgram(file);
      const title = basename(file, ".cmp");
      const built = await previewPage(
        program,
        runAll(program),
        title,
        (notice) => console.log(warningLine(file, notice)),
      );
      page = built.html.replace("</body>", `${RELOAD}</body>`);
      console.log(`${new Date().toLocaleTimeString()} built ${file}`);
      for (const defect of built.defects) console.log(`warning: ${defect}`);
    } catch (error) {
      const message =
        error instanceof DslError
          ? errorMessages(error).join("\n")
          : String(error);
      page = errorPage(message);
      console.log(`${new Date().toLocaleTimeString()} ${message}`);
    }
    for (const c of clients) c.write("data: reload\n\n");
  };

  const server = previewServer(() => page, clients);
  const watcher = watchFolder(file, rebuild);
  void rebuild().then(() => {
    server.listen(port, "127.0.0.1", () => {
      console.log(`watching ${file}: open http://localhost:${port}`);
    });
  });
  process.on("SIGINT", () => {
    watcher.close();
    server.close();
    process.exit(0);
  });
}
