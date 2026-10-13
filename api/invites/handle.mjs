/**
 * GET  /api/invites/handle?token=...           -> preview do convite (sem login)
 * POST /api/invites/handle?token=...&op=accept -> aceitar (precisa estar logado;
 *                                                 se nao estiver, o frontend abre login/signup primeiro)
 * POST /api/invites/handle?token=...&op=signup -> body: { email, password, displayName }
 *      Cria usuario com senha + aceita convite + abre sessao em um unico passo.
 * POST /api/invites/handle?token=...&op=magic  -> dispara magic link com invite_id setado.
 */
import { exec, one } from '../_lib/db.mjs';
import {
    requireAuth, hashPassword, createSession, setSessionCookie,
    uid, randomToken, TTL, isValidEmail
} from '../_lib/auth.mjs';
import { sendEmail, magicLinkEmail } from '../_lib/email.mjs';
import { readJson, ok, badRequest, notFound, serverError } from '../_lib/http.mjs';

async function loadInvite(token) {
    if (!token) return null;
    return one(
        `SELECT i.*, f.name AS family_name, u.display_name AS inviter_name, u.email AS inviter_email
           FROM invites i
           JOIN families f ON f.id = i.family_id
           JOIN users u ON u.id = i.invited_by
          WHERE i.token = ?`,
        [token]
    );
}

function inviteStatus(inv) {
    if (!inv) return 'invalido';
    if (inv.revoked_at) return 'revogado';
    if (inv.accepted_at) return 'aceito';
    if (inv.expires_at < Date.now()) return 'expirado';
    return 'pendente';
}

async function joinFamily(userId, inv) {
    const exists = await one(
        `SELECT 1 AS x FROM family_members WHERE family_id = ? AND user_id = ?`,
        [inv.family_id, userId]
    );
    if (!exists) {
        await exec(
            `INSERT INTO family_members(family_id,user_id,role,member_id,joined_at) VALUES(?,?,?,?,?)`,
            [inv.family_id, userId, inv.role || 'member', inv.member_id || null, Date.now()]
        );
    }
    await exec(`UPDATE invites SET accepted_at = ? WHERE id = ?`, [Date.now(), inv.id]);
}

export default async function handler(req, res) {
    try {
        const url = new URL(req.url, 'http://x');
        const token = url.searchParams.get('token');
        const op = url.searchParams.get('op');

        if (req.method === 'GET') {
            const inv = await loadInvite(token);
            if (!inv) return notFound(res, 'convite_invalido');
            return ok(res, {
                status: inviteStatus(inv),
                invite: {
                    email: inv.email,
                    family_name: inv.family_name,
                    inviter_name: inv.inviter_name || inv.inviter_email,
                    expires_at: inv.expires_at
                }
            });
        }

        if (req.method !== 'POST') return badRequest(res, 'metodo_invalido');

        const inv = await loadInvite(token);
        if (!inv) return notFound(res, 'convite_invalido');
        const status = inviteStatus(inv);
        if (status !== 'pendente') return badRequest(res, 'convite_' + status);

        if (op === 'accept') {
            const user = await requireAuth(req, res);
            if (!user) return; // 401
            // exige que o email do user bata com o do convite (UX importante)
            if ((user.email || '').toLowerCase() !== (inv.email || '').toLowerCase()) {
                return badRequest(res, 'email_difere_do_convite', { expected: inv.email });
            }
            await joinFamily(user.userId, inv);
            return ok(res, { ok: true, familyId: inv.family_id });
        }

        if (op === 'signup') {
            const { password, displayName } = await readJson(req);
            if (!password || typeof password !== 'string' || password.length < 6) {
                return badRequest(res, 'senha_min_6_caracteres');
            }
            let user = await one(`SELECT id, password_hash FROM users WHERE email = ?`, [inv.email]);
            if (user && user.password_hash) {
                return badRequest(res, 'usuario_ja_tem_senha_use_login');
            }
            if (!user) {
                const id = uid();
                user = { id };
                await exec(
                    `INSERT INTO users(id,email,password_hash,display_name,created_at) VALUES(?,?,?,?,?)`,
                    [id, inv.email, await hashPassword(password), (displayName || '').trim() || null, Date.now()]
                );
            } else {
                // user existia sem senha (criado via magic link); definimos senha agora
                await exec(
                    `UPDATE users SET password_hash = ?, display_name = COALESCE(display_name, ?) WHERE id = ?`,
                    [await hashPassword(password), (displayName || '').trim() || null, user.id]
                );
            }
            await joinFamily(user.id, inv);
            const sess = await createSession(user.id, req.headers['user-agent'] || '');
            setSessionCookie(res, sess.token);
            return ok(res, { ok: true, familyId: inv.family_id, user: { id: user.id, email: inv.email } });
        }

        if (op === 'magic') {
            const newToken = randomToken(32);
            const now = Date.now();
            await exec(
                `INSERT INTO magic_links(token,email,purpose,invite_id,created_at,expires_at) VALUES(?,?,?,?,?,?)`,
                [newToken, inv.email, 'invite', inv.id, now, now + TTL.MAGIC_MS]
            );
            try { await sendEmail(magicLinkEmail(inv.email, newToken)); } catch (e) { console.error(e); }
            return ok(res, { ok: true });
        }

        return badRequest(res, 'op_invalida');
    } catch (e) {
        return serverError(res, e);
    }
}
