// A tiny file server for the built app, only for tests on this machine: node tools/serve.mjs [port]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../dist', import.meta.url));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.woff2': 'font/woff2', '.woff': 'font/woff', '.bin': 'application/octet-stream' };
export function serve(port = 0) {
  return new Promise(res => {
    const s = createServer(async (q, r) => {
      const path = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/^\/+/, '') || 'index.html';
      try { const b = await readFile(join(root, path)); r.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' }); r.end(b); }
      catch { r.writeHead(404); r.end(); }
    }).listen(port, '127.0.0.1', () => res({ url: `http://127.0.0.1:${s.address().port}/`, close: () => s.close() }));
  });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) serve(Number(process.argv[2] ?? 4180)).then(s => console.log(s.url));
