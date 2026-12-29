import { createReadStream, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { ROOT } from './config.js';
const dir = join(ROOT, 'dist');
const types = {
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.html': 'text/html',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.png': 'image/png',
  '.txt': 'text/plain',
};
export function files(req, res, url) {
  const path = url === '/' ? '/index.html' : url;
  const type = types[extname(path)];
  const target = join(dir, path);
  if (
    !['GET', 'HEAD'].includes(req.method) ||
    !type ||
    !/^\/(?:assets\/|fonts\/)?[a-zA-Z0-9_-]+\.[a-z0-9]+$/.test(path) ||
    !statSync(target, { throwIfNoEntry: false })?.isFile()
  ) {
    res.writeHead(404);
    res.end('{"error":"Not found"}');
    return;
  }
  res.setHeader('Content-Type', type);
  res.setHeader(
    'Cache-Control',
    path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
  );
  if (req.method === 'HEAD') return res.end();
  createReadStream(target)
    .on('error', () => res.destroy())
    .pipe(res);
}
