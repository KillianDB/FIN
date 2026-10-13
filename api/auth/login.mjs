import { one } from '../_lib/db.mjs';
import { verifyPassword, createSession, setSessionCookie, isValidEmail } from '../_lib/auth.mjs';
import { readJson, badRequest, ok, unauthorized, serverError } from '../_lib/http.mjs';

export default async function handler(req, res) {
    if (req.method !== 'POST') return badRequest(res, 'metodo_invalido');
    try {
        const { email, password } = await readJson(req);
        if (!isValidEmail(email) || !password) return badRequest(res, 'credenciais_invalidas');
        const e = email.toLowerCase().trim();
        const user = await one(`SELECT id, email, password_hash, display_name FROM users WHERE email = ?`, [e]);
        if (!user || !user.password_hash) return unauthorized(res, 'credenciais_invalidas');
        const okPwd = await verifyPassword(password, user.password_hash);
        if (!okPwd) return unauthorized(res, 'credenciais_invalidas');

        const sess = await createSession(user.id, req.headers['user-agent'] || '');
        setSessionCookie(res, sess.token);
        return ok(res, { user: { id: user.id, email: user.email, displayName: user.display_name } });
    } catch (e) {
        return serverError(res, e);
    }
}
