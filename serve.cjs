const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const {root, publicFiles, headers} = require('./server/public.cjs');
const {handler} = require('./server/http.cjs');

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8'
};

const port = Number(process.env.PORT) || 4173;

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    handler(req, res);
    return;
  }
  let route = url.pathname.slice(1) || 'index.html';
  if (route === 'admin') route = 'admin.html';
  if (route === 'policies') route = 'policies.html';
  if (route === 'favicon.ico') route = 'assets/brand-mark.svg';
  const allowed = new Set(publicFiles());
  if (!allowed.has(route)) {
    res.writeHead(404).end();
    return;
  }
  fs.readFile(path.join(root, route), (err, data) => {
    if (err) {
      res.writeHead(404).end();
      return;
    }
    const ext = path.extname(route);
    res.writeHead(200, {
      ...headers,
      'Content-Type': types[ext] || 'application/octet-stream',
      'Cache-Control': route.startsWith('assets/') ? 'public, max-age=86400' : 'no-cache'
    }).end(data);
  });
}).listen(port, '127.0.0.1', () => console.log('Xalveriq studio running at http://127.0.0.1:' + port));
