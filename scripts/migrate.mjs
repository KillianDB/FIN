/**
 * Aplica o schema no Turso. Rode UMA VEZ apos criar o banco:
 *   npm run migrate
 *
 * Carrega .env.local automaticamente (se existir).
 */
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');

// Carrega .env.local ou .env
for (const name of ['.env.local', '.env']) {
    const p = resolve(root, name);
    if (existsSync(p)) {
        const src = readFileSync(p, 'utf-8');
        for (const line of src.split(/\r?\n/)) {
            const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
            if (m && !process.env[m[1]]) {
                let v = m[2];
                if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
                    v = v.slice(1, -1);
                }
                process.env[m[1]] = v;
            }
        }
        console.log('Carregado', name);
        break;
    }
}

const { createClient } = await import('@libsql/client');
const { SCHEMA, SCHEMA_ALTERS, SCHEMA_POST_INDEXES, SCHEMA_BACKFILLS } = await import('../api/_lib/schema.mjs');

const url = process.env.TURSO_DATABASE_URL;
const authToken = process.env.TURSO_AUTH_TOKEN;
if (!url) {
    console.error('Configure TURSO_DATABASE_URL e TURSO_AUTH_TOKEN no .env.local antes.');
    process.exit(1);
}

const db = createClient({ url, authToken });

const stmts = SCHEMA
    .split(/;\s*\n/)
    .map(s => s.trim())
    .filter(s => s.length > 0);

console.log(`Aplicando ${stmts.length} comandos do schema...`);
for (const s of stmts) {
    try {
        await db.execute(s);
    } catch (err) {
        console.error('Falhou:', s.slice(0, 80) + (s.length > 80 ? '...' : ''));
        console.error(err.message);
        process.exit(1);
    }
}

// ALTER TABLE para colunas novas em DBs ja existentes (ANTES dos indices que as usam)
if (SCHEMA_ALTERS && SCHEMA_ALTERS.length) {
    console.log(`Verificando ${SCHEMA_ALTERS.length} colunas extras...`);
    for (const alt of SCHEMA_ALTERS) {
        try {
            const info = await db.execute(`PRAGMA table_info(${alt.table})`);
            const cols = (info.rows || []).map(r => r.name || r[1]);
            if (cols.includes(alt.column)) {
                console.log(`  ok (ja existe): ${alt.table}.${alt.column}`);
                continue;
            }
            await db.execute(`ALTER TABLE ${alt.table} ADD COLUMN ${alt.column} ${alt.ddl}`);
            console.log(`  adicionada: ${alt.table}.${alt.column}`);
        } catch (err) {
            console.error(`Falhou ALTER ${alt.table}.${alt.column}:`, err.message);
            process.exit(1);
        }
    }
}

if (SCHEMA_POST_INDEXES && SCHEMA_POST_INDEXES.length) {
    console.log(`Aplicando ${SCHEMA_POST_INDEXES.length} indices pos-ALTER...`);
    for (const s of SCHEMA_POST_INDEXES) {
        try {
            await db.execute(s);
        } catch (err) {
            console.error('Falhou:', s);
            console.error(err.message);
            process.exit(1);
        }
    }
}

if (SCHEMA_BACKFILLS && SCHEMA_BACKFILLS.length) {
    console.log(`Aplicando ${SCHEMA_BACKFILLS.length} backfills...`);
    for (const s of SCHEMA_BACKFILLS) {
        try {
            const r = await db.execute(s);
            console.log(`  ok: ${s.slice(0, 72)}${s.length > 72 ? '...' : ''} (rows=${r.rowsAffected ?? '?'})`);
        } catch (err) {
            console.error('Falhou backfill:', s);
            console.error(err.message);
            process.exit(1);
        }
    }
}

console.log('OK. Schema aplicado.');
