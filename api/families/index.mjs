/**
 * GET  /api/families       -> lista familias do usuario
 * POST /api/families       -> cria familia (body: { name })
 */
import { rows, exec } from '../_lib/db.mjs';
import { requireAuth, uid } from '../_lib/auth.mjs';
import { readJson, ok, created, badRequest, serverError } from '../_lib/http.mjs';

export default async function handler(req, res) {
    try {
        const user = await requireAuth(req, res);
        if (!user) return;

        if (req.method === 'GET') {
            const list = await rows(
                `SELECT f.id, f.name, fm.role, fm.member_id, f.owner_id, f.created_at, f.updated_at
                   FROM family_members fm
                   JOIN families f ON f.id = fm.family_id
                  WHERE fm.user_id = ? AND f.deleted_at IS NULL
                  ORDER BY f.name COLLATE NOCASE`,
                [user.userId]
            );
            return ok(res, { families: list });
        }

        if (req.method === 'POST') {
            const { name } = await readJson(req);
            const n = (name || '').trim();
            if (!n) return badRequest(res, 'nome_obrigatorio');
            const id = uid();
            const now = Date.now();
            await exec(
                `INSERT INTO families(id,name,owner_id,created_at,updated_at) VALUES(?,?,?,?,?)`,
                [id, n, user.userId, now, now]
            );
            await exec(
                `INSERT INTO family_members(family_id,user_id,role,joined_at) VALUES(?,?,?,?)`,
                [id, user.userId, 'owner', now]
            );
            return created(res, { family: { id, name: n, role: 'owner', owner_id: user.userId } });
        }

        return badRequest(res, 'metodo_invalido');
    } catch (e) {
        return serverError(res, e);
    }
}
