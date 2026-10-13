/**
 * Cliente Turso (libSQL) para todas as APIs serverless.
 * Mantem uma unica instancia por processo (lambda warm).
 */
import { createClient } from '@libsql/client';

let _client = null;

export function getDb() {
    if (_client) return _client;
    const url = process.env.TURSO_DATABASE_URL;
    const authToken = process.env.TURSO_AUTH_TOKEN;
    if (!url) throw new Error('TURSO_DATABASE_URL nao configurada');
    _client = createClient({ url, authToken });
    return _client;
}

/** Helper: executa uma query e retorna apenas as linhas. */
export async function rows(sql, args) {
    const r = await getDb().execute({ sql, args: args || [] });
    return r.rows.map(rowToObj);
}

/** Helper: executa uma query e retorna apenas a primeira linha (ou null). */
export async function one(sql, args) {
    const r = await rows(sql, args);
    return r[0] || null;
}

/** Helper: executa uma query sem retornar linhas. */
export async function exec(sql, args) {
    return getDb().execute({ sql, args: args || [] });
}

/** Helper: transacao com batch. */
export async function batch(statements) {
    return getDb().batch(statements, 'write');
}

function rowToObj(row) {
    // libSQL ja retorna como objeto, mas numeros bigint precisam virar number
    const out = {};
    for (const k of Object.keys(row)) {
        const v = row[k];
        out[k] = (typeof v === 'bigint') ? Number(v) : v;
    }
    return out;
}
