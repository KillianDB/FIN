/* FinManager - Service Worker
 * Cache-first para o shell estatico e para o sql.js (CDN).
 * Network-only para /api/* (auth/sync/familias precisam ser sempre frescos).
 */
const CACHE = 'fin-v20';
const SQLJS_VERSION = '1.10.3';
const SQLJS_BASE = `https://cdn.jsdelivr.net/npm/sql.js@${SQLJS_VERSION}/dist/`;

const SHELL = [
    './',
    './index.html',
    './styles.css',
    './app.js',
    './reports.js',
    './db.js',
    './auth.js',
    './manifest.json',
    './icons/icon-dark.jpg',
    './icons/icon-light.jpg',
    './icons/FIN-loading-claro.gif',
    './icons/FIN-loading-escuro.gif',
    SQLJS_BASE + 'sql-wasm.js',
    SQLJS_BASE + 'sql-wasm.wasm'
];

function matchShell(cache) {
    // cleanUrls da Vercel pode servir o shell em /, /index ou /index.html
    return cache.match('./')
        .then((c) => c || cache.match('./index.html'))
        .then((c) => c || cache.match('/'));
}

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE).then(async (cache) => {
            await Promise.all(SHELL.map(async (url) => {
                try { await cache.add(url); } catch (e) { /* ignora se offline */ }
            }));
        }).then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
        ).then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;

    const url = new URL(req.url);

    if (url.origin === self.location.origin) {
        if (url.pathname.startsWith('/api/')) return;

        // Qualquer navegacao do app (/, /index.html, invite, magic) serve o shell.
        // Evita ERR_FAILED no atalho PWA quando start_url antigo aponta para /index.html
        // com cleanUrls + offline/modo aviao.
        if (req.mode === 'navigate') {
            event.respondWith(
                caches.open(CACHE).then(async (cache) => {
                    const cached = await matchShell(cache);
                    if (cached) return cached;
                    try {
                        const res = await fetch('./');
                        if (res && res.status === 200) {
                            cache.put('./', res.clone()).catch(() => {});
                        }
                        return res;
                    } catch (e) {
                        return new Response('Offline', { status: 503, statusText: 'Offline' });
                    }
                })
            );
            return;
        }
    }

    event.respondWith(
        caches.match(req).then((cached) => {
            if (cached) return cached;
            return fetch(req)
                .then((res) => {
                    if (res && res.status === 200 && (res.type === 'basic' || res.type === 'cors')) {
                        const copy = res.clone();
                        caches.open(CACHE).then((cache) => cache.put(req, copy)).catch(() => {});
                    }
                    return res;
                })
                .catch(() => {
                    if (req.mode === 'navigate') {
                        return caches.open(CACHE).then(matchShell);
                    }
                    return new Response('', { status: 504 });
                });
        })
    );
});
