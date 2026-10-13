/**
 * GET  /api/sync?familyId=...&since=0     -> retorna mudancas desde "since" (ms)
 * POST /api/sync?familyId=...             -> body: { changes: { tabela: [rows...] } }
 *      Aplica LWW (last-write-wins) por updated_at. Devolve { now, applied, conflicts }.
 *
 * Estrategia LWW:
 *   - Cada row tem updated_at (ms) e deleted_at (nullable).
 *   - INSERT/UPDATE: aplica somente se row.updated_at > local.updated_at (ou nao existe).
 *   - DELETE: marca deleted_at (soft delete) com a mesma logica.
 *   - O cliente envia o conjunto inteiro de colunas que conhece.
 *   - O servidor responde "now" (timestamp do servidor) que o cliente guarda como ultimo sync.
 */
import { rows, one, exec, batch } from '../_lib/db.mjs';
import { requireAuth, requireFamilyMember } from '../_lib/auth.mjs';
import { SYNC_TABLES } from '../_lib/schema.mjs';
import { readJson, ok, badRequest, forbidden, serverError } from '../_lib/http.mjs';

const TABLES = Object.keys(SYNC_TABLES);

export default async function handler(req, res) {
    try {
        const user = await requireAuth(req, res);
        if (!user) return;

        const url = new URL(req.url, 'http://x');
        const familyId = url.searchParams.get('familyId');
        if (!familyId) return badRequest(res, 'familyId_obrigatorio');

        const fm = await requireFamilyMember(user.userId, familyId);
        if (!fm) return forbidden(res, 'sem_acesso_a_familia');

        if (req.method === 'GET') return await pull(req, res, familyId, url);
        if (req.method === 'POST') return await push(req, res, familyId);
        return badRequest(res, 'metodo_invalido');
    } catch (e) {
        return serverError(res, e);
    }
}

async function pull(req, res, familyId, url) {
    const since = parseInt(url.searchParams.get('since') || '0', 10) || 0;
    const out = {};
    for (const t of TABLES) {
        const cols = SYNC_TABLES[t];
        out[t] = await rows(
            `SELECT ${cols.join(',')} FROM ${t} WHERE family_id = ? AND updated_at > ? ORDER BY updated_at`,
            [familyId, since]
        );
    }
    return ok(res, { now: Date.now(), changes: out });
}

async function push(req, res, familyId) {
    const body = await readJson(req);
    const changes = body && body.changes;
    if (!changes || typeof changes !== 'object') return badRequest(res, 'changes_obrigatorio');

    const stats = { applied: 0, skipped: 0, byTable: {} };

    for (const t of TABLES) {
        const list = Array.isArray(changes[t]) ? changes[t] : [];
        if (!list.length) { stats.byTable[t] = { applied: 0, skipped: 0 }; continue; }
        const cols = SYNC_TABLES[t];

        let applied = 0, skipped = 0;
        for (const row of list) {
            if (!row || !row.id) { skipped++; continue; }
            // forca o family_id certo (impede push em familia alheia)
            row.family_id = familyId;
            const ts = Number(row.updated_at) || 0;
            if (!ts) { skipped++; continue; }

            const existing = await one(`SELECT updated_at FROM ${t} WHERE id = ?`, [row.id]);
            if (existing && Number(existing.updated_at) >= ts) { skipped++; continue; }

            const placeholders = cols.map(() => '?').join(',');
            const args = cols.map(c => row[c] === undefined ? null : row[c]);

            if (existing) {
                const sets = cols.filter(c => c !== 'id').map(c => `${c} = ?`).join(',');
                const vals = cols.filter(c => c !== 'id').map(c => row[c] === undefined ? null : row[c]);
                await exec(`UPDATE ${t} SET ${sets} WHERE id = ?`, [...vals, row.id]);
            } else {
                await exec(`INSERT INTO ${t}(${cols.join(',')}) VALUES(${placeholders})`, args);
            }
            applied++;
        }
        stats.applied += applied; stats.skipped += skipped;
        stats.byTable[t] = { applied, skipped };
    }

    return ok(res, { now: Date.now(), ...stats });
}
