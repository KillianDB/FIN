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
 *   - O pull filtra por synced_at (hora do servidor na gravacao), nunca por updated_at: uma
 *     linha criada offline e enviada horas depois tem updated_at antigo, mas synced_at novo.
 *
 * PRIVACIDADE (tabelas em PRIVATE_TABLES, ex.: orcamento pessoal):
 *   - Pull: so entrega linhas do proprio usuario (owner_user_id) ou com visibility = 'family'.
 *     Linhas de outros que ficaram "particulares" depois de ja terem sido compartilhadas
 *     voltam como tombstone sem conteudo (apaga a copia local), e so quando since > 0.
 *   - Push: so o dono grava/edita. owner_user_id e sempre forcado para o usuario logado.
 *
 * LATENCIA: o banco pode estar longe da funcao serverless, entao cada ida ao banco conta.
 *   - Pull: sessao + membro + todas as tabelas numa unica ida (batch de leitura).
 *   - Push: por tabela, uma leitura em lote e uma escrita em lote.
 */
import { one, batch, batchRows } from '../_lib/db.mjs';
import { requireAuthWith } from '../_lib/auth.mjs';
import { SYNC_TABLES, PRIVATE_TABLES } from '../_lib/schema.mjs';
import { readJson, ok, badRequest, forbidden, serverError } from '../_lib/http.mjs';

const TABLES = Object.keys(SYNC_TABLES);
const VISIBILITIES = new Set(['private', 'family']);
// Push gravado durante um pull (ou por outra instancia com relogio um pouco diferente)
// pode ter synced_at menor que o "now" devolvido; o proximo pull rebaixa essa janela.
const PULL_OVERLAP_MS = 60000;
const SESSION_USER = `(SELECT user_id FROM sessions WHERE token = ?)`;

const membershipQuery = (token, familyId) => ({
    sql: `SELECT fm.* FROM sessions s
            JOIN family_members fm ON fm.user_id = s.user_id
           WHERE s.token = ? AND fm.family_id = ?`,
    args: [token, familyId]
});

export default async function handler(req, res) {
    try {
        const url = new URL(req.url, 'http://x');
        const familyId = url.searchParams.get('familyId');
        if (!familyId) return badRequest(res, 'familyId_obrigatorio');

        if (req.method === 'GET') return await pull(req, res, familyId, url);
        if (req.method === 'POST') return await push(req, res, familyId);
        return badRequest(res, 'metodo_invalido');
    } catch (e) {
        return serverError(res, e);
    }
}

function pullQueries(token, familyId, since) {
    const out = [];
    for (const t of TABLES) {
        const cols = SYNC_TABLES[t].join(',');
        if (!PRIVATE_TABLES[t]) {
            out.push({
                table: t,
                sql: `SELECT ${cols} FROM ${t} WHERE family_id = ? AND synced_at > ? ORDER BY synced_at`,
                args: [familyId, since]
            });
            continue;
        }
        out.push({
            table: t,
            sql: `SELECT ${cols} FROM ${t}
                   WHERE family_id = ? AND synced_at > ?
                     AND (owner_user_id = ${SESSION_USER} OR visibility = 'family')
                   ORDER BY synced_at`,
            args: [familyId, since, token]
        });
        if (since > 0) {
            out.push({
                table: t,
                hidden: true,
                sql: `SELECT id, updated_at FROM ${t}
                       WHERE family_id = ? AND synced_at > ?
                         AND owner_user_id <> ${SESSION_USER} AND visibility <> 'family'`,
                args: [familyId, since, token]
            });
        }
    }
    return out;
}

async function pull(req, res, familyId, url) {
    const startedAt = Date.now();
    const since = parseInt(url.searchParams.get('since') || '0', 10) || 0;
    // As consultas de dados rodam junto com a validacao da sessao; o resultado so e
    // devolvido depois que sessao e membro da familia forem confirmados.
    let queries = [];
    const auth = await requireAuthWith(req, res, (token) => {
        queries = pullQueries(token, familyId, since);
        return [membershipQuery(token, familyId), ...queries];
    });
    if (!auth) return;
    const [membership, ...data] = auth.results;
    if (!membership[0]) return forbidden(res, 'sem_acesso_a_familia');

    const out = {};
    for (const t of TABLES) out[t] = [];
    queries.forEach((q, i) => {
        if (!q.hidden) { out[q.table] = out[q.table].concat(data[i]); return; }
        out[q.table] = out[q.table].concat(data[i].map(r => ({
            ...PRIVATE_TABLES[q.table].hidden,
            id: r.id,
            family_id: familyId,
            updated_at: r.updated_at,
            deleted_at: r.updated_at
        })));
    });
    return ok(res, { now: startedAt - PULL_OVERLAP_MS, changes: out });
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

async function push(req, res, familyId) {
    const auth = await requireAuthWith(req, res, (token) => [membershipQuery(token, familyId)]);
    if (!auth) return;
    const user = auth.user;
    const fm = auth.results[0][0];
    if (!fm) return forbidden(res, 'sem_acesso_a_familia');

    const body = await readJson(req);
    const changes = body && body.changes;
    if (!changes || typeof changes !== 'object') return badRequest(res, 'changes_obrigatorio');

    const stats = { applied: 0, skipped: 0, byTable: {} };
    const syncedAt = Date.now();

    // Tabelas em ordem (ex.: personal_budgets antes de personal_budget_items, que
    // confere o orcamento ja gravado).
    for (const t of TABLES) {
        const list = Array.isArray(changes[t]) ? changes[t] : [];
        if (!list.length) { stats.byTable[t] = { applied: 0, skipped: 0 }; continue; }
        const cols = SYNC_TABLES[t];
        const isPrivate = !!PRIVATE_TABLES[t];

        // Uma linha por id (a mais recente), ja com family_id forcado (impede push em familia alheia).
        let skipped = 0;
        const byId = new Map();
        for (const row of list) {
            const ts = Number(row && row.updated_at) || 0;
            if (!row || !row.id || !ts) { skipped++; continue; }
            row.family_id = familyId;
            // apps em versao antiga nao enviam kind (coluna NOT NULL)
            if (t === 'bank_accounts' && !row.kind) row.kind = 'bank';
            const prev = byId.get(row.id);
            if (prev) skipped++;
            if (!prev || Number(prev.updated_at) < ts) byId.set(row.id, row);
        }
        const ids = [...byId.keys()];
        const existingRows = ids.length ? (await batchRows([{
            sql: `SELECT id, updated_at${isPrivate ? ', owner_user_id, family_id' : ''} FROM ${t}
                   WHERE id IN (${ids.map(() => '?').join(',')})`,
            args: ids
        }]))[0] : [];
        const existingById = new Map(existingRows.map(r => [r.id, r]));

        const writes = [];
        for (const row of byId.values()) {
            const existing = existingById.get(row.id) || null;
            if (existing && isPrivate && existing.family_id !== familyId) { skipped++; continue; }
            if (existing && Number(existing.updated_at) >= Number(row.updated_at)) { skipped++; continue; }
            if (isPrivate && !(await preparePrivateRow(t, row, existing, user, fm))) { skipped++; continue; }

            // O WHERE do upsert repete o LWW no proprio banco: protege contra pushes concorrentes.
            const wcols = [...cols, 'synced_at'];
            row.synced_at = syncedAt;
            const sets = wcols.filter(c => c !== 'id').map(c => `${c} = excluded.${c}`).join(',');
            writes.push({
                sql: `INSERT INTO ${t}(${wcols.join(',')}) VALUES(${wcols.map(() => '?').join(',')})
                      ON CONFLICT(id) DO UPDATE SET ${sets}
                      WHERE excluded.updated_at > ${t}.updated_at`,
                args: wcols.map(c => row[c] === undefined ? null : row[c])
            });
        }
        if (writes.length) await batch(writes);

        stats.applied += writes.length; stats.skipped += skipped;
        stats.byTable[t] = { applied: writes.length, skipped };
    }

    return ok(res, { now: Date.now(), ...stats });
}
