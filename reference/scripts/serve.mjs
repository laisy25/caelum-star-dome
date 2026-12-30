#!/usr/bin/env node
// Minimal static file server for the zero-build reference. No dependencies.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const port = Number(process.env.PORT ?? process.argv[2] ?? 4173);
const host = process.env.HOST ?? '127.0.0.1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.woff2': 'font/woff2',
};

const server = createServer(async (req, res) => {
  try {
    const requestPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    let relative = requestPath === '/' ? '/index.html' : requestPath;
    const target = path.resolve(root, '.' + relative);
    if (!target.startsWith(root)) {
      res.writeHead(403).end('forbidden');
      return;
    }
    let info = await stat(target);
    if (info.isDirectory()) {
      relative = relative.replace(/\/?$/, '/') + 'index.html';
      const indexed = path.resolve(root, '.' + relative);
      info = await stat(indexed);
      return send(indexed);
    }
    return send(target);
  } catch (err) {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('not found');
  }

  async function send(file) {
    const data = await readFile(file);
    const type = MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream';
    res.writeHead(200, {
      'content-type': type,
      'cache-control': 'no-store',
      'content-length': data.length,
    });
    res.end(data);
  }
});

server.listen(port, host, () => {
  console.log(`CAELUM reference: http://${host}:${port}/`);
});
