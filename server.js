const http = require("http");
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const PORT = Number(process.env.PORT) || 3000;
const ROOT = __dirname;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".txt": "text/plain; charset=utf-8",
};

const COMPRESSIBLE = new Set([".html", ".css", ".js", ".json", ".svg", ".txt"]);
const CACHE_LONG = new Set([".json", ".woff2", ".woff", ".ttf", ".otf", ".jpg", ".png", ".webp", ".mp4", ".webm"]);

const server = http.createServer((req, res) => {
  const urlPath = (req.url || "/").split("?")[0];
  let rel;
  try {
    rel = decodeURIComponent(urlPath);
  } catch {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("Bad Request");
  }
  if (rel === "/") rel = "/index.html";

  const fullPath = path.resolve(ROOT, "." + rel);
  if (!fullPath.startsWith(ROOT)) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    return res.end("Forbidden");
  }

  fs.stat(fullPath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      return res.end("Not Found");
    }

    const ext = path.extname(fullPath).toLowerCase();
    const contentType = MIME[ext] || "application/octet-stream";
    const cacheControl = CACHE_LONG.has(ext) ? "public, max-age=3600" : "no-cache";
    const total = stat.size;
    const range = req.headers.range;

    /* HTTP Range streaming (206 Partial Content) for instant HD video preview */
    if (range) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(String(range).trim());
      if (!m) {
        res.writeHead(416, { "Content-Range": `bytes */${total}` });
        return res.end();
      }
      const start = m[1] ? parseInt(m[1], 10) : 0;
      const end = m[2] ? Math.min(parseInt(m[2], 10), total - 1) : Math.min(start + 1024 * 1024 - 1, total - 1);
      if (start >= total || start > end) {
        res.writeHead(416, { "Content-Range": `bytes */${total}` });
        return res.end();
      }
      const chunkSize = end - start + 1;
      res.writeHead(206, {
        "Content-Range": `bytes ${start}-${end}/${total}`,
        "Accept-Ranges": "bytes",
        "Content-Length": chunkSize,
        "Content-Type": contentType,
        "Cache-Control": cacheControl,
      });
      if (req.method === "HEAD") return res.end();
      return fs.createReadStream(fullPath, { start, end }).pipe(res);
    }

    const headers = {
      "Content-Type": contentType,
      "Accept-Ranges": "bytes",
      "Cache-Control": cacheControl,
    };

    if (req.method === "HEAD") {
      headers["Content-Length"] = total;
      res.writeHead(200, headers);
      return res.end();
    }

    const acceptEncoding = String(req.headers["accept-encoding"] || "");
    const stream = fs.createReadStream(fullPath);

    if (COMPRESSIBLE.has(ext) && /\bgzip\b/i.test(acceptEncoding)) {
      headers["Content-Encoding"] = "gzip";
      headers["Vary"] = "Accept-Encoding";
      res.writeHead(200, headers);
      stream.pipe(zlib.createGzip()).pipe(res);
    } else {
      headers["Content-Length"] = total;
      res.writeHead(200, headers);
      stream.pipe(res);
    }
  });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Koma running at http://localhost:${PORT}/`);
  console.log(`Preview the 2-step unlock gate at http://localhost:${PORT}/?gate`);
});
