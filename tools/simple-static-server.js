const http = require('http');
const fs = require('fs');
const path = require('path');
const port = process.env.PORT || 8080;
const root = path.resolve(__dirname, '..');

const mime = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

const server = http.createServer((req, res) => {
  try {
    let urlPath = decodeURIComponent(req.url.split('?')[0]);
    if (urlPath === '/') urlPath = '/index.html';
    const filePath = path.join(root, urlPath);
    if (!filePath.startsWith(root)) {
      res.writeHead(403); res.end('Forbidden'); return;
    }
    fs.stat(filePath, (err, stats) => {
      if (err) { res.writeHead(404); res.end('Not found'); return; }
      if (stats.isDirectory()) {
        // try index.html
        const idx = path.join(filePath, 'index.html');
        if (fs.existsSync(idx)) {
          serveFile(idx, res); return;
        } else { res.writeHead(403); res.end('Forbidden'); return; }
      }
      serveFile(filePath, res);
    });
  } catch (e) { res.writeHead(500); res.end('Server error'); }
});

function serveFile(filePath, res) {
  const ext = path.extname(filePath).toLowerCase();
  const type = mime[ext] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': type });
  const stream = fs.createReadStream(filePath);
  stream.pipe(res);
  stream.on('error', () => { res.writeHead(500); res.end('Stream error'); });
}

server.listen(port, () => {
  console.log(`Static server running at http://127.0.0.1:${port}/ (root: ${root})`);
});

process.on('SIGINT', () => { server.close(() => process.exit(0)); });
