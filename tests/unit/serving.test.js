import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer, request } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { createAppServer } from "../../scripts/serve.mjs";

async function listen(server) {
  await new Promise((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  return `http://127.0.0.1:${server.address().port}`;
}

async function rawStatus(origin, path) {
  return new Promise((resolve, reject) => {
    request(`${origin}${path}`, (response) => {
      response.resume();
      resolve(response.statusCode);
    }).on("error", reject).end();
  });
}

test("the production server serves build files with isolation headers and blocks paths outside the build", async (t) => {
  const root = await mkdtemp(join(tmpdir(), "cpnn-serving-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await writeFile(join(root, "index.html"), "<h1>CPNN</h1>");
  await writeFile(join(root, "module.wasm"), Buffer.from([0, 97, 115, 109]));

  const server = createAppServer({ root: `${root}/` });
  const origin = await listen(server);
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const page = await fetch(origin);
  assert.equal(page.status, 200);
  assert.equal(page.headers.get("content-type"), "text/html; charset=utf-8");
  assert.equal(page.headers.get("cross-origin-opener-policy"), "same-origin");
  assert.equal(page.headers.get("cross-origin-embedder-policy"), "require-corp");
  assert.equal(await page.text(), "<h1>CPNN</h1>");

  const wasm = await fetch(`${origin}/module.wasm`);
  assert.equal(wasm.headers.get("content-type"), "application/wasm");
  assert.deepEqual(Buffer.from(await wasm.arrayBuffer()), Buffer.from([0, 97, 115, 109]));
  assert.equal((await fetch(`${origin}/missing.js`)).status, 404);
  assert.equal(await rawStatus(origin, "/..%2foutside.txt"), 404);
});

test("the production server preserves API paths and POST data without forwarding credentials", async (t) => {
  const received = [];
  const upstream = createServer(async (request, response) => {
    let body = "";
    for await (const chunk of request) body += chunk;
    received.push({ url: request.url, method: request.method, headers: request.headers, body });
    response.setHeader("Content-Type", "application/json");
    response.setHeader("Set-Cookie", "upstream=session");
    response.end(JSON.stringify({ ok: true }));
  });
  const upstreamOrigin = await listen(upstream);
  t.after(() => new Promise((resolve) => upstream.close(resolve)));

  const server = createAppServer({
    routes: new Map([
      ["/stringdb-api", `${upstreamOrigin}/api`],
      ["/omnipathdb-api", upstreamOrigin],
    ]),
  });
  const origin = await listen(server);
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const stringResponse = await fetch(`${origin}/stringdb-api/json/network?species=9606`, {
    method: "POST",
    headers: {
      Authorization: "Bearer private",
      Cookie: "session=private",
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "identifiers=TP53",
  });
  assert.equal(stringResponse.status, 200);
  assert.deepEqual(await stringResponse.json(), { ok: true });
  assert.equal(stringResponse.headers.get("set-cookie"), null);
  assert.equal(received[0].url, "/api/json/network?species=9606");
  assert.equal(received[0].method, "POST");
  assert.equal(received[0].body, "identifiers=TP53");
  assert.equal(received[0].headers.authorization, undefined);
  assert.equal(received[0].headers.cookie, undefined);

  const omniResponse = await fetch(`${origin}/omnipathdb-api/enz_sub?format=json`);
  assert.equal(omniResponse.status, 200);
  assert.equal(received[1].url, "/enz_sub?format=json");
});
