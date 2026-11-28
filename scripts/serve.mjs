import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
const port = Number(process.env.PORT || 4173);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};
const allowed = new Set([
  '/index.html',
  '/style.css',
  '/script.js',
  '/sw.js',
  '/offline-manifest.js',
]);
const server = http.createServer((req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const pathname = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(405).end();
      return;
    }
    const target = path.resolve(root, '.' + pathname);
    if (!target.startsWith(root + path.sep)) {
      res.writeHead(403).end();
      return;
    }
    const relativePath = '/' + path.relative(root, target).split(path.sep).join('/');
    if (
      !allowed.has(relativePath) &&
      !relativePath.startsWith('/vendor/') &&
      !relativePath.startsWith('/js/')
    ) {
      res.writeHead(404).end();
      return;
    }
    const stat = fs.statSync(target);
    if (!stat.isFile()) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, {
      'Content-Type': types[path.extname(target)] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
    });
    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    fs.createReadStream(target).pipe(res);
  } catch {
    res.writeHead(404).end('Arquivo não encontrado.');
  }
});
server.on('error', (error) => {
  console.error(
    error.code === 'EADDRINUSE'
      ? `A porta ${port} já está em uso. Abra http://127.0.0.1:${port} ou escolha outra porta na variável PORT.`
      : error.message
  );
  process.exitCode = 1;
});
server.listen(port, '127.0.0.1', () => console.log(`Local: http://127.0.0.1:${port}`));
