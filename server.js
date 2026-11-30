import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const port = Number(process.env.PORT || 4178);
const mime = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml' };

createServer(async (request, response) => {
  if (!['GET', 'HEAD'].includes(request.method)) {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  const pathname = request.url.split('?', 1)[0];
  const path = pathname === '/' ? '/index.html' : pathname;
  if (!/^\/(?:index\.html|favicon\.svg|src\/[a-z-]+\.(?:js|css))$/.test(path)) {
    response.writeHead(404).end();
    return;
  }
  try {
    const content = await readFile(fileURLToPath(new URL('.' + path, import.meta.url)));
    response.writeHead(200, {
      'Content-Type': mime[path.split('.').pop()] + '; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff'
    }).end(request.method === 'HEAD' ? undefined : content);
  } catch {
    response.writeHead(404).end();
  }
}).on('error', error => {
  console.error('Could not start the dashboard:', error.message);
  process.exitCode = 1;
}).listen(port, '127.0.0.1', () => {
  console.log('Trading Dashboard is running at http://127.0.0.1:' + port);
});
