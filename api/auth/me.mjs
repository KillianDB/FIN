import { rows } from '../_lib/db.mjs';
import { requireAuth } from '../_lib/auth.mjs';
import { ok, serverError, badRequest } from '../_lib/http.mjs';

export default async function handler(req, res) {
    if (req.method !== 'GET') return badRequest(res, 'metodo_invalido');
    try {
        const user = await requireAuth(req, res);
        if (!user) return; // 401 ja foi enviado

        const families = await rows(
            `SELECT f.id, f.name, fm.role, fm.member_id, f.owner_id
               FROM family_members fm
               JOIN families f ON f.id = fm.family_id
              WHERE fm.user_id = ?
                AND f.deleted_at IS NULL
              ORDER BY f.name COLLATE NOCASE`,
            [user.userId]
        );
        return ok(res, {
            user: { id: user.userId, email: user.email, displayName: user.displayName },
            families
        });
    } catch (e) {
        return serverError(res, e);
    }
}
