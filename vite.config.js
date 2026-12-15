import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

async function readNodeRequestBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function scripthouseLocalApi() {
  return {
    name: 'scripthouse-local-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith('/api/')) {
          return next();
        }
        try {
          const url = new URL(req.url, `http://${req.headers.host || '127.0.0.1:5173'}`);
          const pathname = url.pathname;
          let handlerMod = null;

          if (pathname === '/api/auth/session') {
            handlerMod = await import('./api/auth/session.js');
          } else if (pathname === '/api/auth/login') {
            handlerMod = await import('./api/auth/login.js');
          } else if (pathname === '/api/auth/logout') {
            handlerMod = await import('./api/auth/logout.js');
          } else if (pathname === '/api/projects') {
            handlerMod = await import('./api/projects/index.js');
          } else if (pathname.startsWith('/api/projects/')) {
            handlerMod = await import('./api/projects/[projectId].js');
          } else if (pathname === '/api/access') {
            handlerMod = await import('./api/access/index.js');
          } else if (pathname.startsWith('/api/access/')) {
            handlerMod = await import('./api/access/[id].js');
          } else if (pathname.startsWith('/api/share/')) {
            handlerMod = await import('./api/share/[token].js');
          }

          if (!handlerMod) {
            res.statusCode = 404;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'API route not found' }));
            return;
          }

          const method = (req.method || 'GET').toUpperCase();
          const fn = handlerMod[method];
          if (typeof fn !== 'function') {
            res.statusCode = 405;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Method not allowed' }));
            return;
          }

          const headers = new Headers();
          for (const [k, v] of Object.entries(req.headers)) {
            if (Array.isArray(v)) headers.set(k, v.join(', '));
            else if (v !== undefined) headers.set(k, String(v));
          }

          const hasBody = method !== 'GET' && method !== 'HEAD';
          const bodyBuf = hasBody ? await readNodeRequestBody(req) : undefined;
          const webReq = new Request(url.toString(), {
            method,
            headers,
            body: hasBody && bodyBuf?.length ? bodyBuf : undefined,
          });

          const webRes = await fn(webReq);
          res.statusCode = webRes.status;

          const setCookies =
            typeof webRes.headers.getSetCookie === 'function'
              ? webRes.headers.getSetCookie()
              : [];
          webRes.headers.forEach((value, key) => {
            if (key.toLowerCase() !== 'set-cookie') {
              res.setHeader(key, value);
            }
          });
          if (setCookies.length > 0) {
            res.setHeader('Set-Cookie', setCookies);
          }

          const buf = Buffer.from(await webRes.arrayBuffer());
          res.end(buf);
        } catch (err) {
          console.error('Local API middleware error:', err);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Internal dev API error' }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), scripthouseLocalApi()],
});
