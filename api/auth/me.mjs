import { requireAuthWith } from '../_lib/auth.mjs';
import { ok, serverError, badRequest } from '../_lib/http.mjs';

export default async function handler(req, res) {
    if (req.method !== 'GET') return badRequest(res, 'metodo_invalido');
    try {
        const auth = await requireAuthWith(req, res, (token) => [{
            sql: `SELECT f.id, f.name, fm.role, fm.member_id, f.owner_id
                    FROM sessions s
                    JOIN family_members fm ON fm.user_id = s.user_id
                    JOIN families f ON f.id = fm.family_id
                   WHERE s.token = ?
                     AND f.deleted_at IS NULL
                   ORDER BY f.name COLLATE NOCASE`,
            args: [token]
        }]);
        if (!auth) return; // 401 ja foi enviado
        const { user, results: [families] } = auth;

        return ok(res, {
            user: { id: user.userId, email: user.email, displayName: user.displayName },
            families
        });
    } catch (e) {
        return serverError(res, e);
    }
}
