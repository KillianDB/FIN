/**
 * Helpers de resposta JSON, parse de body, parse de cookie.
 */

export function json(res, status, data) {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify(data));
}

export const ok = (res, data) => json(res, 200, data);
export const created = (res, data) => json(res, 201, data);
export const noContent = (res) => { res.statusCode = 204; res.end(); };
export const badRequest = (res, msg, extra) => json(res, 400, { error: msg || 'bad_request', ...(extra || {}) });
export const unauthorized = (res, msg) => json(res, 401, { error: msg || 'unauthorized' });
export const forbidden = (res, msg) => json(res, 403, { error: msg || 'forbidden' });
export const notFound = (res, msg) => json(res, 404, { error: msg || 'not_found' });
export const serverError = (res, err) => {
    console.error('SERVER ERROR:', err);
    json(res, 500, { error: 'server_error', message: String(err && err.message || err) });
};

export async function readJson(req) {
    if (req.body !== undefined) {
        if (typeof req.body === 'string') {
            try { return JSON.parse(req.body); } catch { return {}; }
        }
        return req.body || {};
    }
    return await new Promise((resolve, reject) => {
        let raw = '';
        req.setEncoding('utf-8');
        req.on('data', c => raw += c);
        req.on('end', () => {
            if (!raw) return resolve({});
            try { resolve(JSON.parse(raw)); } catch (e) { reject(new Error('json_invalido')); }
        });
        req.on('error', reject);
    });
}

export function parseCookies(req) {
    const out = {};
    const h = req.headers && req.headers.cookie;
    if (!h) return out;
    for (const part of h.split(';')) {
        const i = part.indexOf('=');
        if (i < 0) continue;
        const k = part.slice(0, i).trim();
        const v = part.slice(i + 1).trim();
        if (k) out[k] = decodeURIComponent(v);
    }
    return out;
}

export function setCookie(res, name, value, opts) {
    const o = opts || {};
    const parts = [`${name}=${encodeURIComponent(value)}`];
    if (o.maxAge != null) parts.push(`Max-Age=${Math.floor(o.maxAge)}`);
    if (o.expires)        parts.push(`Expires=${o.expires.toUTCString()}`);
    parts.push(`Path=${o.path || '/'}`);
    if (o.domain)         parts.push(`Domain=${o.domain}`);
    if (o.httpOnly !== false) parts.push('HttpOnly');
    if (o.secure !== false)   parts.push('Secure');
    parts.push(`SameSite=${o.sameSite || 'Lax'}`);
    const existing = res.getHeader('Set-Cookie');
    const cookie = parts.join('; ');
    if (Array.isArray(existing))      res.setHeader('Set-Cookie', existing.concat(cookie));
    else if (typeof existing === 'string') res.setHeader('Set-Cookie', [existing, cookie]);
    else                              res.setHeader('Set-Cookie', cookie);
}

export function clearCookie(res, name) {
    setCookie(res, name, '', { maxAge: 0 });
}
