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
 *
 * PRIVACIDADE (tabelas em PRIVATE_TABLES, ex.: orcamento pessoal):
 *   - Pull: so entrega linhas do proprio usuario (owner_user_id) ou com visibility = 'family'.
 *     Linhas de outros que ficaram "particulares" depois de ja terem sido compartilhadas
 *     voltam como tombstone sem conteudo (apaga a copia local), e so quando since > 0.
 *   - Push: so o dono grava/edita. owner_user_id e sempre forcado para o usuario logado.
 */
import { rows, one, exec } from '../_lib/db.mjs';
import { requireAuth, requireFamilyMember } from '../_lib/auth.mjs';
import { SYNC_TABLES, PRIVATE_TABLES } from '../_lib/schema.mjs';
import { readJson, ok, badRequest, forbidden, serverError } from '../_lib/http.mjs';

const TABLES = Object.keys(SYNC_TABLES);
const VISIBILITIES = new Set(['private', 'family']);

export default async function handler(req, res) {
    try {
        const user = await requireAuth(req, res);
        if (!user) return;

        const url = new URL(req.url, 'http://x');
        const familyId = url.searchParams.get('familyId');
        if (!familyId) return badRequest(res, 'familyId_obrigatorio');

        const fm = await requireFamilyMember(user.userId, familyId);
        if (!fm) return forbidden(res, 'sem_acesso_a_familia');

        if (req.method === 'GET') return await pull(req, res, familyId, url, user);
        if (req.method === 'POST') return await push(req, res, familyId, user, fm);
        return badRequest(res, 'metodo_invalido');
    } catch (e) {
        return serverError(res, e);
    }
}

async function pullPrivate(t, familyId, since, userId) {
    const cols = SYNC_TABLES[t];
    const visible = await rows(
        `SELECT ${cols.join(',')} FROM ${t}
          WHERE family_id = ? AND updated_at > ?
            AND (owner_user_id = ? OR visibility = 'family')
          ORDER BY updated_at`,
        [familyId, since, userId]
    );
    let hidden = [];
    if (since > 0) {
        const h = await rows(
            `SELECT id, updated_at FROM ${t}
              WHERE family_id = ? AND updated_at > ?
                AND owner_user_id <> ? AND visibility <> 'family'`,
            [familyId, since, userId]
        );
        hidden = h.map(r => ({
            ...PRIVATE_TABLES[t].hidden,
            id: r.id,
            family_id: familyId,
            updated_at: r.updated_at,
            deleted_at: r.updated_at
        }));
    }
    return visible.concat(hidden);
}

async function pull(req, res, familyId, url, user) {
    const since = parseInt(url.searchParams.get('since') || '0', 10) || 0;
    const out = {};
    for (const t of TABLES) {
        if (PRIVATE_TABLES[t]) {
            out[t] = await pullPrivate(t, familyId, since, user.userId);
            continue;
        }
        const cols = SYNC_TABLES[t];
        out[t] = await rows(
            `SELECT ${cols.join(',')} FROM ${t} WHERE family_id = ? AND updated_at > ? ORDER BY updated_at`,
            [familyId, since]
        );
    }
    return ok(res, { now: Date.now(), changes: out });
}

/**
 * Valida/normaliza uma linha de tabela privada. Retorna false se deve ser ignorada.
 * `existing` = linha atual no servidor (ou null).
 */
async function preparePrivateRow(t, row, existing, user, fm) {
    // so o dono altera uma linha existente
    if (existing && existing.owner_user_id !== user.userId) return false;
    row.owner_user_id = user.userId;
    if (!VISIBILITIES.has(row.visibility)) row.visibility = 'private';

    if (t === 'personal_budgets') {
        // o perfil (member) do orcamento e sempre o vinculado ao usuario logado
        if (!fm.member_id) return false;
        row.member_id = fm.member_id;
        return true;
    }
    if (t === 'personal_budget_items') {
        if (!row.budget_id) return false;
        const b = await one(
            `SELECT id FROM personal_budgets WHERE id = ? AND owner_user_id = ? AND family_id = ?`,
            [row.budget_id, user.userId, row.family_id]
        );
        return !!b;
    }
    return true;
}

async function push(req, res, familyId, user, fm) {
    const body = await readJson(req);
    const changes = body && body.changes;
    if (!changes || typeof changes !== 'object') return badRequest(res, 'changes_obrigatorio');

    const stats = { applied: 0, skipped: 0, byTable: {} };

    for (const t of TABLES) {
        const list = Array.isArray(changes[t]) ? changes[t] : [];
        if (!list.length) { stats.byTable[t] = { applied: 0, skipped: 0 }; continue; }
        const cols = SYNC_TABLES[t];
        const isPrivate = !!PRIVATE_TABLES[t];

        let applied = 0, skipped = 0;
        for (const row of list) {
            if (!row || !row.id) { skipped++; continue; }
            // forca o family_id certo (impede push em familia alheia)
            row.family_id = familyId;
            const ts = Number(row.updated_at) || 0;
            if (!ts) { skipped++; continue; }

            const existing = await one(
                `SELECT updated_at${isPrivate ? ', owner_user_id, family_id' : ''} FROM ${t} WHERE id = ?`,
                [row.id]
            );
            if (existing && isPrivate && existing.family_id !== familyId) { skipped++; continue; }
            if (existing && Number(existing.updated_at) >= ts) { skipped++; continue; }

            if (isPrivate && !(await preparePrivateRow(t, row, existing, user, fm))) { skipped++; continue; }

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
