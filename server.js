import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRoomApiMiddleware } from "./roomApi.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.join(__dirname, "dist");
const port = Number(process.env.PORT) || 5173;
const api = createRoomApiMiddleware({ port });

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon"
};

const server = http.createServer((req, res) => {
  api(req, res, () => {
    const urlPath = (req.url || "/").split("?")[0];
    const rel = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
    const candidate = path.resolve(distDir, rel);
    const inside = candidate === distDir || candidate.startsWith(distDir + path.sep);
    const filePath =
      inside && fs.existsSync(candidate) && fs.statSync(candidate).isFile()
        ? candidate
        : path.join(distDir, "index.html");

    if (!fs.existsSync(filePath)) {
      res.statusCode = 404;
      res.end("Build not found. Run npm run build.");
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.setHeader("Content-Type", MIME[ext] || "application/octet-stream");
    fs.createReadStream(filePath).pipe(res);
  });
});

server.listen(port, "0.0.0.0", () => {
  console.log(`IPL Auction & Cricket Arena live on http://0.0.0.0:${port}`);
});
