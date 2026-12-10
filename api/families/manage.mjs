/**
 * Endpoint composto (familyId via querystring) para acoes administrativas:
 *   GET  /api/families/manage?familyId=...&op=members  -> lista membros + convites pendentes
 *   POST /api/families/manage?familyId=...&op=invite   -> body: { email, role?, memberId? } -> cria convite
 *   POST /api/families/manage?familyId=...&op=link-member -> body: { memberId|null } vincula o usuario logado ao seu perfil
 *   POST /api/families/manage?familyId=...&op=revoke   -> body: { inviteId }
 *   POST /api/families/manage?familyId=...&op=remove   -> body: { userId } (so owner)
 *   POST /api/families/manage?familyId=...&op=leave    -> sair da familia
 *   POST /api/families/manage?familyId=...&op=rename   -> body: { name }
 *   POST /api/families/manage?familyId=...&op=delete   -> exclui a familia (so owner; sem despesas/receitas)
 */
import { rows, one, exec } from '../_lib/db.mjs';
import { requireAuth, requireFamilyMember, ensureRole, uid, randomToken, TTL, isValidEmail } from '../_lib/auth.mjs';
import { sendEmail, inviteEmail } from '../_lib/email.mjs';
import { readJson, ok, badRequest, forbidden, notFound, serverError } from '../_lib/http.mjs';

export default async function handler(req, res) {
    try {
        const user = await requireAuth(req, res);
        if (!user) return;

        const url = new URL(req.url, 'http://x');
        const familyId = url.searchParams.get('familyId');
        const op = url.searchParams.get('op');
        if (!familyId || !op) return badRequest(res, 'familyId_e_op_obrigatorios');

        const fm = await requireFamilyMember(user.userId, familyId);
        if (!fm) return forbidden(res, 'sem_acesso_a_familia');
        const family = await one(`SELECT * FROM families WHERE id = ? AND deleted_at IS NULL`, [familyId]);
        if (!family) return notFound(res, 'familia_nao_encontrada');

        if (req.method === 'GET' && op === 'members') {
            const members = await rows(
                `SELECT fm.user_id, fm.role, fm.member_id, fm.joined_at, u.email, u.display_name
                   FROM family_members fm
                   JOIN users u ON u.id = fm.user_id
                  WHERE fm.family_id = ?
                  ORDER BY fm.joined_at`,
                [familyId]
            );
            const invites = await rows(
                `SELECT id, email, role, member_id, created_at, expires_at, accepted_at, revoked_at
                   FROM invites
                  WHERE family_id = ? AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at > ?
                  ORDER BY created_at DESC`,
                [familyId, Date.now()]
            );
            return ok(res, { family, members, invites });
        }

        if (req.method !== 'POST') return badRequest(res, 'metodo_invalido');

        if (op === 'invite') {
            if (!ensureRole(res, fm, 'admin')) return;
            const { email, role, memberId } = await readJson(req);
            if (!isValidEmail(email)) return badRequest(res, 'email_invalido');
            const e = email.toLowerCase().trim();

            // ja eh membro?
            const userByEmail = await one(`SELECT id FROM users WHERE email = ?`, [e]);
            if (userByEmail) {
                const already = await one(
                    `SELECT 1 AS x FROM family_members WHERE family_id = ? AND user_id = ?`,
                    [familyId, userByEmail.id]
                );
                if (already) return badRequest(res, 'usuario_ja_eh_membro');
            }

            // convite ja pendente?
            const pend = await one(
                `SELECT id FROM invites
                  WHERE family_id = ? AND email = ?
                    AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at > ?`,
                [familyId, e, Date.now()]
            );
            if (pend) return badRequest(res, 'convite_ja_pendente', { inviteId: pend.id });

            const id = uid();
            const token = randomToken(32);
            const now = Date.now();
            await exec(
                `INSERT INTO invites(id,family_id,email,invited_by,role,member_id,token,created_at,expires_at)
                 VALUES(?,?,?,?,?,?,?,?,?)`,
                [id, familyId, e, user.userId, role || 'member', memberId || null, token, now, now + TTL.INVITE_MS]
            );

            try {
                const inviter = await one(`SELECT display_name, email FROM users WHERE id = ?`, [user.userId]);
                await sendEmail(inviteEmail({
                    email: e,
                    familyName: family.name,
                    inviterName: (inviter && (inviter.display_name || inviter.email)) || '',
                    token
                }));
            } catch (err) {
                console.error('Falha ao enviar convite:', err);
            }
            return ok(res, { invite: { id, email: e, token, expires_at: now + TTL.INVITE_MS } });
        }

        if (op === 'link-member') {
            // Vincula o USUARIO LOGADO ao seu proprio perfil (members). Cada usuario
            // so altera o proprio vinculo; nunca o de outro usuario.
            const { memberId } = await readJson(req);
            if (!memberId) {
                await exec(
                    `UPDATE family_members SET member_id = NULL WHERE family_id = ? AND user_id = ?`,
                    [familyId, user.userId]
                );
                return ok(res, { ok: true, memberId: null });
            }
            const mem = await one(
                `SELECT id FROM members WHERE id = ? AND family_id = ? AND deleted_at IS NULL`,
                [memberId, familyId]
            );
            if (!mem) return notFound(res, 'membro_nao_encontrado');
            const taken = await one(
                `SELECT user_id FROM family_members
                  WHERE family_id = ? AND member_id = ? AND user_id != ?`,
                [familyId, memberId, user.userId]
            );
            if (taken) return badRequest(res, 'membro_ja_vinculado');
            await exec(
                `UPDATE family_members SET member_id = ? WHERE family_id = ? AND user_id = ?`,
                [memberId, familyId, user.userId]
            );
            return ok(res, { ok: true, memberId });
        }

        if (op === 'revoke') {
            if (!ensureRole(res, fm, 'admin')) return;
            const { inviteId } = await readJson(req);
            if (!inviteId) return badRequest(res, 'inviteId_obrigatorio');
            const inv = await one(`SELECT * FROM invites WHERE id = ? AND family_id = ?`, [inviteId, familyId]);
            if (!inv) return notFound(res, 'convite_nao_encontrado');
            await exec(`UPDATE invites SET revoked_at = ? WHERE id = ?`, [Date.now(), inviteId]);
            return ok(res, { ok: true });
        }

        if (op === 'remove') {
            if (!ensureRole(res, fm, 'owner')) return;
            const { userId } = await readJson(req);
            if (!userId) return badRequest(res, 'userId_obrigatorio');
            if (userId === family.owner_id) return badRequest(res, 'nao_pode_remover_owner');
            await exec(`DELETE FROM family_members WHERE family_id = ? AND user_id = ?`, [familyId, userId]);
            return ok(res, { ok: true });
        }

        if (op === 'leave') {
            if (fm.role === 'owner') return badRequest(res, 'owner_nao_pode_sair');
            await exec(`DELETE FROM family_members WHERE family_id = ? AND user_id = ?`, [familyId, user.userId]);
            return ok(res, { ok: true });
        }

        if (op === 'rename') {
            if (!ensureRole(res, fm, 'admin')) return;
            const { name } = await readJson(req);
            const n = (name || '').trim();
            if (!n) return badRequest(res, 'nome_obrigatorio');
            await exec(`UPDATE families SET name = ?, updated_at = ? WHERE id = ?`, [n, Date.now(), familyId]);
            return ok(res, { ok: true, name: n });
        }

        if (op === 'delete') {
            // So o dono pode excluir, e somente se nao houver despesas/receitas vinculadas.
            if (!ensureRole(res, fm, 'owner')) return;
            const cnt = await one(
                `SELECT COUNT(1) AS c FROM transactions WHERE family_id = ? AND deleted_at IS NULL`,
                [familyId]
            );
            if (cnt && Number(cnt.c) > 0) {
                return badRequest(res, 'familia_com_lancamentos', { count: Number(cnt.c) });
            }
            const now = Date.now();
            await exec(`UPDATE families SET deleted_at = ?, updated_at = ? WHERE id = ?`, [now, now, familyId]);
            await exec(
                `UPDATE invites SET revoked_at = ? WHERE family_id = ? AND accepted_at IS NULL AND revoked_at IS NULL`,
                [now, familyId]
            );
            return ok(res, { ok: true });
        }

        return badRequest(res, 'op_invalida');
    } catch (e) {
        return serverError(res, e);
    }
}
