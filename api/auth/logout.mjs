import { destroySession, clearSessionCookie, COOKIE_NAME } from '../_lib/auth.mjs';
import { parseCookies, ok, badRequest, serverError } from '../_lib/http.mjs';

export default async function handler(req, res) {
    if (req.method !== 'POST') return badRequest(res, 'metodo_invalido');
    try {
        const cookies = parseCookies(req);
        await destroySession(cookies[COOKIE_NAME]);
        clearSessionCookie(res);
        return ok(res, { ok: true });
    } catch (e) {
        return serverError(res, e);
    }
}
