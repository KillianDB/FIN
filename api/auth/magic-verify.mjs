/**
 * POST /api/auth/magic-verify
 *   body: { token }
 * Consome o magic link, cria/usa o usuario e devolve a sessao em cookie.
 * Se o token tiver invite_id, ja faz a pessoa entrar na familia.
 */
import { exec, one } from '../_lib/db.mjs';
import { uid, createSession, setSessionCookie } from '../_lib/auth.mjs';
import { readJson, badRequest, ok, serverError, notFound } from '../_lib/http.mjs';

export default async function handler(req, res) {
    if (req.method !== 'POST') return badRequest(res, 'metodo_invalido');
    try {
        const { token } = await readJson(req);
        if (!token || typeof token !== 'string') return badRequest(res, 'token_invalido');

        const ml = await one(`SELECT * FROM magic_links WHERE token = ?`, [token]);
        if (!ml) return notFound(res, 'token_invalido');
        if (ml.used_at) return badRequest(res, 'token_ja_usado');
        if (ml.expires_at < Date.now()) return badRequest(res, 'token_expirado');

        await exec(`UPDATE magic_links SET used_at = ? WHERE token = ?`, [Date.now(), token]);

        // Encontra ou cria usuario
        let user = await one(`SELECT id, email, display_name FROM users WHERE email = ?`, [ml.email]);
        if (!user) {
            const id = uid();
            await exec(
                `INSERT INTO users(id,email,password_hash,display_name,created_at) VALUES(?,?,?,?,?)`,
                [id, ml.email, null, null, Date.now()]
            );
            user = { id, email: ml.email, display_name: null };
        }

        // Se foi convite, aceita aqui mesmo
        let acceptedFamilyId = null;
        if (ml.invite_id) {
            const inv = await one(`SELECT * FROM invites WHERE id = ?`, [ml.invite_id]);
            if (inv && !inv.accepted_at && !inv.revoked_at && inv.expires_at >= Date.now()) {
                const exists = await one(
                    `SELECT 1 AS x FROM family_members WHERE family_id = ? AND user_id = ?`,
                    [inv.family_id, user.id]
                );
                if (!exists) {
                    await exec(
                        `INSERT INTO family_members(family_id,user_id,role,member_id,joined_at) VALUES(?,?,?,?,?)`,
                        [inv.family_id, user.id, inv.role || 'member', inv.member_id || null, Date.now()]
                    );
                }
                await exec(`UPDATE invites SET accepted_at = ? WHERE id = ?`, [Date.now(), inv.id]);
                acceptedFamilyId = inv.family_id;
            }
        }

        const sess = await createSession(user.id, req.headers['user-agent'] || '');
        setSessionCookie(res, sess.token);
        return ok(res, {
            user: { id: user.id, email: user.email, displayName: user.display_name },
            acceptedFamilyId
        });
    } catch (e) {
        return serverError(res, e);
    }
}
