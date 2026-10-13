import { exec, one } from '../_lib/db.mjs';
import { uid, hashPassword, createSession, setSessionCookie, isValidEmail } from '../_lib/auth.mjs';
import { readJson, badRequest, created, serverError } from '../_lib/http.mjs';

export default async function handler(req, res) {
    if (req.method !== 'POST') return badRequest(res, 'metodo_invalido');
    try {
        const { email, password, displayName } = await readJson(req);
        if (!isValidEmail(email)) return badRequest(res, 'email_invalido');
        if (!password || typeof password !== 'string' || password.length < 6) {
            return badRequest(res, 'senha_min_6_caracteres');
        }
        const e = email.toLowerCase().trim();
        const exists = await one(`SELECT id FROM users WHERE email = ?`, [e]);
        if (exists) return badRequest(res, 'email_ja_cadastrado');

        const id = uid();
        const hash = await hashPassword(password);
        await exec(
            `INSERT INTO users(id,email,password_hash,display_name,created_at) VALUES (?,?,?,?,?)`,
            [id, e, hash, (displayName || '').trim() || null, Date.now()]
        );
        const sess = await createSession(id, req.headers['user-agent'] || '');
        setSessionCookie(res, sess.token);

        return created(res, { user: { id, email: e, displayName: displayName || null } });
    } catch (e) {
        return serverError(res, e);
    }
}
