import { open, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { resolve, sep } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import mime from "mime-types";

const buildRoot = fileURLToPath(new URL("../build/", import.meta.url));
const apiRoutes = new Map([
  ["/stringdb-api", "https://string-db.org/api"],
  ["/omnipathdb-api", "https://omnipathdb.org"],
]);

function sendStatus(response, status) {
  response.writeHead(status);
  response.end();
}

function filePathFor(root, pathname) {
  const path = resolve(root, `.${decodeURIComponent(pathname)}`);
  return path === root || path.startsWith(`${root}${sep}`) ? path : null;
}

async function serveFile(request, response, root, pathname) {
  if (request.method !== "GET" && request.method !== "HEAD") return sendStatus(response, 405);

  let path = filePathFor(root, pathname);
  if (!path) return sendStatus(response, 404);

  try {
    if ((await stat(path)).isDirectory()) path = resolve(path, "index.html");
    const file = await open(path, "r");
    try {
      const fileInfo = await file.stat();
      if (!fileInfo.isFile()) return sendStatus(response, 404);
      response.writeHead(200, {
        "Content-Type": mime.contentType(mime.lookup(path)) || "application/octet-stream",
        "Content-Length": fileInfo.size,
      });
      if (request.method === "HEAD") return response.end();
      await pipeline(file.createReadStream(), response);
    } finally {
      await file.close();
    }
  } catch (error) {
    if (response.headersSent) throw error;
    if (error.code === "ENOENT" || error.code === "ENOTDIR") return sendStatus(response, 404);
    throw error;
  }
}

async function proxyApi(request, response, url, prefix, origin) {
  if (url.pathname === prefix) return sendStatus(response, 404);

  const headers = {};
  for (const name of ["accept", "content-type"]) {
    if (request.headers[name]) headers[name] = request.headers[name];
  }

  const upstream = await fetch(`${origin}${url.pathname.slice(prefix.length)}${url.search}`, {
    method: request.method,
    headers,
    body: request.method === "GET" || request.method === "HEAD" ? undefined : request,
    duplex: "half",
    signal: AbortSignal.timeout(60_000),
  });
  const responseHeaders = {};
  for (const name of ["content-type", "cache-control"]) {
    const value = upstream.headers.get(name);
    if (value) responseHeaders[name] = value;
  }
  response.writeHead(upstream.status, responseHeaders);
  if (request.method === "HEAD" || !upstream.body) return response.end();
  await pipeline(Readable.fromWeb(upstream.body), response);
}

export function createAppServer({ root = buildRoot, routes = apiRoutes } = {}) {
  const staticRoot = resolve(root);
  return createServer(async (request, response) => {
    response.setHeader("Cross-Origin-Opener-Policy", "same-origin");
    response.setHeader("Cross-Origin-Embedder-Policy", "require-corp");

    let route;
    try {
      const url = new URL(request.url, "http://localhost");
      route = [...routes].find(([prefix]) => url.pathname === prefix || url.pathname.startsWith(`${prefix}/`));
      if (route) await proxyApi(request, response, url, ...route);
      else await serveFile(request, response, staticRoot, url.pathname);
    } catch (error) {
      console.error("Request failed:", error);
      if (!response.headersSent) sendStatus(response, error instanceof URIError ? 400 : route ? 502 : 500);
      else response.destroy(error);
    }
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const port = Number(process.env.PORT ?? 3000);
  createAppServer().listen(port, "127.0.0.1", () => {
    console.info(`CPNN serving on http://127.0.0.1:${port}`);
  });
}
