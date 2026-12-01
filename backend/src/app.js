import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { routeApi } from './routes/api-routes.js';
import { sendJson } from './utils/http.js';

const dashboardFiles = new Map([
  ['/', ['../../frontend/dashboard.html', 'text/html; charset=utf-8']],
  ['/admin', ['../../frontend/dashboard.html', 'text/html; charset=utf-8']],
  ['/assets/css/dashboard.css', ['../../frontend/assets/css/dashboard.css', 'text/css; charset=utf-8']],
  ['/assets/js/dashboard.js', ['../../frontend/assets/js/dashboard.js', 'text/javascript; charset=utf-8']],
  ['/assets/js/api.js', ['../../frontend/assets/js/api.js', 'text/javascript; charset=utf-8']],
  ['/assets/images/druk-cinema-logo.png', ['../../frontend/assets/images/druk-cinema-logo.png', 'image/png']]
]);

async function serveDashboard(request, response) {
  if (!['GET', 'HEAD'].includes(request.method)) return false;
  const entry = dashboardFiles.get(new URL(request.url, 'http://localhost').pathname);
  if (!entry) return false;
  try {
    const body = await readFile(fileURLToPath(new URL(entry[0], import.meta.url)));
    response.writeHead(200, {
      'Content-Type': entry[1],
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff'
    });
    response.end(request.method === 'HEAD' ? undefined : body);
  } catch {
    response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    response.end('Dashboard asset not found');
  }
  return true;
}

export function createApp(store, { frontendOrigin = 'http://localhost:3000' } = {}) {
  return createServer(async (request, response) => {
    response.setHeader('X-Content-Type-Options', 'nosniff');
    if (await serveDashboard(request, response)) return;
    const localOrigin = `${request.socket.encrypted ? 'https' : 'http'}://${request.headers.host}`;
    const allowed = [frontendOrigin, 'http://127.0.0.1:3000', localOrigin];
    if (request.headers.origin && !allowed.includes(request.headers.origin)) {
      return sendJson(response, 403, { error: 'Origin is not allowed' });
    }
    if (request.headers.origin) {
      response.setHeader('Access-Control-Allow-Origin', request.headers.origin);
      response.setHeader('Vary', 'Origin');
    }
    if (request.method === 'OPTIONS') {
      response.writeHead(204, {
        'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type'
      });
      return response.end();
    }
    try { await routeApi(request, response, store); }
    catch (error) {
      if (!error.status) console.error(error);
      sendJson(response, error.status ?? 500, { error: error.status ? error.message : 'An unexpected server error occurred' });
    }
  });
}
