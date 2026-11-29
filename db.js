/* =====================================================
   FinManager - Camada de dados (SQLite via sql.js)
   - 1 banco SQLite por familia (espelho local do Turso)
   - Persistencia em IndexedDB (Uint8Array do arquivo .db)
   - Sync com /api/sync (pull + push) via FinDB.sync.*
   - Soft-delete + updated_at em todas as tabelas para LWW
   ===================================================== */
(function (global) {
    'use strict';

    const IDB_NAME = 'finmanager';
    const IDB_VERSION = 1;
    const STORE_FAMILIES = 'families';   // {id, name, role?, ownerId?, createdAt, updatedAt, lastPulledAt}
    const STORE_DBS = 'dbs';
    const STORE_APP = 'app';

    function openIDB() {
        return new Promise((resolve, reject) => {
            const req = indexedDB.open(IDB_NAME, IDB_VERSION);
            req.onupgradeneeded = () => {
                const idb = req.result;
                if (!idb.objectStoreNames.contains(STORE_FAMILIES)) idb.createObjectStore(STORE_FAMILIES, { keyPath: 'id' });
                if (!idb.objectStoreNames.contains(STORE_DBS))      idb.createObjectStore(STORE_DBS);
                if (!idb.objectStoreNames.contains(STORE_APP))      idb.createObjectStore(STORE_APP);
            };
            req.onsuccess = () => resolve(req.result);
            req.onerror   = () => reject(req.error);
        });
    }
    const idbTx  = (idb, store, mode) => idb.transaction(store, mode).objectStore(store);
    const idbPut = (s, v, k) => new Promise((res, rej) => { const r = k!==undefined? s.put(v,k) : s.put(v); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); });
    const idbGet = (s, k)    => new Promise((res, rej) => { const r = s.get(k); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); });
    const idbDel = (s, k)    => new Promise((res, rej) => { const r = s.delete(k); r.onsuccess=()=>res(); r.onerror=()=>rej(r.error); });
    const idbAll = (s)       => new Promise((res, rej) => { const r = s.getAll(); r.onsuccess=()=>res(r.result||[]); r.onerror=()=>rej(r.error); });

    // -------- sql.js loader ----------
    const SQLJS_VERSION = '1.10.3';
    const SQLJS_BASE = `https://cdn.jsdelivr.net/npm/sql.js@${SQLJS_VERSION}/dist/`;

    async function loadSqlJs() {
        if (global.SQL) return global.SQL;
        if (!global.initSqlJs) {
            await new Promise((resolve, reject) => {
                const s = document.createElement('script');
                s.src = SQLJS_BASE + 'sql-wasm.js';
                s.onload = resolve;
                s.onerror = () => reject(new Error('Falha ao carregar sql.js (sem rede?)'));
                document.head.appendChild(s);
            });
        }
        const SQL = await global.initSqlJs({ locateFile: (f) => SQLJS_BASE + f });
        global.SQL = SQL;
        return SQL;
    }

    // -------- Schema ----------
    // IMPORTANTE: as tabelas tem family_id, updated_at, deleted_at para sync.
    // Note que nao usamos FOREIGN KEY entre essas tabelas para nao bloquear o
    // sync (LWW pode aplicar splits antes da transaction, etc).
    const SCHEMA_SQL = `
        CREATE TABLE IF NOT EXISTS meta (
            key   TEXT PRIMARY KEY,
            value TEXT
        );
        CREATE TABLE IF NOT EXISTS members (
            id         TEXT PRIMARY KEY,
            family_id  TEXT NOT NULL,
            name       TEXT NOT NULL,
            icon       TEXT,
            color      TEXT,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL,
            deleted_at INTEGER
        );
        CREATE TABLE IF NOT EXISTS categories (
            id         TEXT PRIMARY KEY,
            family_id  TEXT NOT NULL,
            name       TEXT NOT NULL,
            type       TEXT NOT NULL CHECK(type IN ('expense','income')),
            icon       TEXT,
            color      TEXT,
            budget     REAL,
            sort_order INTEGER DEFAULT 0,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL,
            deleted_at INTEGER
        );
        CREATE TABLE IF NOT EXISTS transactions (
            id                   TEXT PRIMARY KEY,
            family_id            TEXT NOT NULL,
            type                 TEXT NOT NULL CHECK(type IN ('expense','income')),
            amount               REAL NOT NULL,
            payer_id             TEXT NOT NULL,
            category_id          TEXT,
            date                 TEXT NOT NULL,
            comment              TEXT,
            credit_card_id       TEXT,
            installment_group_id TEXT,
            installment_number   INTEGER,
            installment_count    INTEGER,
            purchase_date        TEXT,
            created_at           INTEGER NOT NULL,
            updated_at           INTEGER NOT NULL,
            deleted_at           INTEGER
        );
        CREATE TABLE IF NOT EXISTS credit_cards (
            id           TEXT PRIMARY KEY,
            family_id    TEXT NOT NULL,
            name         TEXT NOT NULL,
            due_day      INTEGER NOT NULL,
            closing_day  INTEGER NOT NULL,
            color        TEXT,
            icon         TEXT,
            created_at   INTEGER NOT NULL,
            updated_at   INTEGER NOT NULL,
            deleted_at   INTEGER
        );
        CREATE TABLE IF NOT EXISTS transaction_splits (
            id             TEXT PRIMARY KEY,
            family_id      TEXT NOT NULL,
            transaction_id TEXT NOT NULL,
            member_id      TEXT NOT NULL,
            share          REAL NOT NULL,
            percent        REAL,
            updated_at     INTEGER NOT NULL,
            deleted_at     INTEGER
        );
        CREATE TABLE IF NOT EXISTS tags (
            id         TEXT PRIMARY KEY,
            family_id  TEXT NOT NULL,
            name       TEXT NOT NULL,
            updated_at INTEGER NOT NULL,
            deleted_at INTEGER,
            UNIQUE (family_id, name)
        );
        CREATE TABLE IF NOT EXISTS transaction_tags (
            id             TEXT PRIMARY KEY,
            family_id      TEXT NOT NULL,
            transaction_id TEXT NOT NULL,
            tag_id         TEXT NOT NULL,
            updated_at     INTEGER NOT NULL,
            deleted_at     INTEGER,
            UNIQUE (transaction_id, tag_id)
        );
        CREATE TABLE IF NOT EXISTS transfers (
            id              TEXT PRIMARY KEY,
            family_id       TEXT NOT NULL,
            from_member_id  TEXT NOT NULL,
            to_member_id    TEXT NOT NULL,
            amount          REAL NOT NULL,
            date            TEXT NOT NULL,
            comment         TEXT,
            created_at      INTEGER NOT NULL,
            updated_at      INTEGER NOT NULL,
            deleted_at      INTEGER
        );
        CREATE INDEX IF NOT EXISTS idx_tx_date     ON transactions(date);
        CREATE INDEX IF NOT EXISTS idx_tx_payer    ON transactions(payer_id);
        CREATE INDEX IF NOT EXISTS idx_tx_category ON transactions(category_id);
        CREATE INDEX IF NOT EXISTS idx_split_tx    ON transaction_splits(transaction_id);
        CREATE INDEX IF NOT EXISTS idx_split_mem   ON transaction_splits(member_id);
        CREATE INDEX IF NOT EXISTS idx_tx_updated  ON transactions(updated_at);
        CREATE INDEX IF NOT EXISTS idx_mem_updated ON members(updated_at);
        CREATE INDEX IF NOT EXISTS idx_cat_updated ON categories(updated_at);
        CREATE INDEX IF NOT EXISTS idx_card_updated ON credit_cards(updated_at);
    `;

    // Tabelas e colunas usadas no sync (precisam casar com api/_lib/schema.mjs SYNC_TABLES)
    const SYNC_TABLES = {
        members: ['id','family_id','name','icon','color','created_at','updated_at','deleted_at'],
        categories: ['id','family_id','name','type','icon','color','budget','sort_order','created_at','updated_at','deleted_at'],
        transactions: [
            'id','family_id','type','amount','payer_id','category_id','date','comment',
            'credit_card_id','installment_group_id','installment_number','installment_count','purchase_date',
            'created_at','updated_at','deleted_at'
        ],
        transaction_splits: ['id','family_id','transaction_id','member_id','share','percent','updated_at','deleted_at'],
        tags: ['id','family_id','name','updated_at','deleted_at'],
        transaction_tags: ['id','family_id','transaction_id','tag_id','updated_at','deleted_at'],
        transfers: ['id','family_id','from_member_id','to_member_id','amount','date','comment','created_at','updated_at','deleted_at'],
        credit_cards: ['id','family_id','name','due_day','closing_day','color','icon','created_at','updated_at','deleted_at']
    };

    const TX_EXTRA_COLUMNS = [
        ['credit_card_id', 'TEXT'],
        ['installment_group_id', 'TEXT'],
        ['installment_number', 'INTEGER'],
        ['installment_count', 'INTEGER'],
        ['purchase_date', 'TEXT']
    ];

    // -------- Default seeds (categorias iniciais para familias novas) ----------
    const DEFAULT_EXPENSE_CATEGORIES = [
        { name: 'Casa',                 icon: 'home',     color: '#f08a3a' },
        { name: 'Compras de mercado',   icon: 'cart',     color: '#3FBF67' },
        { name: 'Lazer',                icon: 'gamepad',  color: '#14b8a6' },
        { name: 'Transporte',           icon: 'car',      color: '#3a86ff' },
        { name: 'Cafe',                 icon: 'coffee',   color: '#a855f7' },
        { name: 'Saude',                icon: 'health',   color: '#ec4899' },
        { name: 'Roupas',               icon: 'shirt',    color: '#f5c84a' },
        { name: 'Educacao',             icon: 'book',     color: '#6c8eef' }
    ];
    const DEFAULT_INCOME_CATEGORIES = [
        { name: 'Salario',  icon: 'wallet',  color: '#3a86ff' },
        { name: 'Presente', icon: 'gift',    color: '#ec4899' },
        { name: 'Juros',    icon: 'bank',    color: '#3FBF67' },
        { name: 'Outros',   icon: 'help',    color: '#3FBF67' }
    ];

    // -------- Estado interno ----------
    let _idb = null;
    let _sql = null;
    let _db = null;
    let _currentFamilyId = null;
    let _seedDefaults = false; // marcado quando uma familia foi criada local-mente sem dados ainda

    function uid() {
        return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    }
    function nowMs() { return Date.now(); }

    async function init() {
        _idb = await openIDB();
        _sql = await loadSqlJs();
    }

    // ---- Familias (registry local) ----
    async function listFamilies() {
        const tx = idbTx(_idb, STORE_FAMILIES, 'readonly');
        const list = await idbAll(tx);
        list.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
        return list;
    }
    async function getCurrentFamilyId() {
        if (_currentFamilyId) return _currentFamilyId;
        const tx = idbTx(_idb, STORE_APP, 'readonly');
        _currentFamilyId = (await idbGet(tx, 'currentFamilyId')) || null;
        return _currentFamilyId;
    }
    async function setCurrentFamilyId(id) {
        _currentFamilyId = id;
        const tx = idbTx(_idb, STORE_APP, 'readwrite');
        await idbPut(tx, id, 'currentFamilyId');
    }
    async function getFamily(id) {
        const tx = idbTx(_idb, STORE_FAMILIES, 'readonly');
        return idbGet(tx, id);
    }
    async function upsertFamily(fam) {
        const tx = idbTx(_idb, STORE_FAMILIES, 'readwrite');
        const existing = await idbGet(tx, fam.id);
        const merged = Object.assign({}, existing || {}, fam);
        merged.updatedAt = nowMs();
        if (!merged.createdAt) merged.createdAt = nowMs();
        await idbPut(tx, merged);
        return merged;
    }
    async function removeLocalFamily(id) {
        const t1 = idbTx(_idb, STORE_FAMILIES, 'readwrite');
        await idbDel(t1, id);
        const t2 = idbTx(_idb, STORE_DBS, 'readwrite');
        await idbDel(t2, id);
        if (_currentFamilyId === id) {
            _currentFamilyId = null;
            const t3 = idbTx(_idb, STORE_APP, 'readwrite');
            await idbDel(t3, 'currentFamilyId');
            if (_db) { _db.close(); _db = null; }
        }
    }

    /**
     * Abre (ou cria) o banco local de uma familia. Recebe o ID do servidor.
     * Se nao houver SQLite local para essa familia, cria um vazio.
     * Marca seedDefaults=true se e a primeira vez (frontend pode rodar pull primeiro
     * e seedar categorias se ainda nada foi sincronizado).
     */
    async function openFamily(serverId, opts) {
        if (_db) { _db.close(); _db = null; }
        const t1 = idbTx(_idb, STORE_DBS, 'readonly');
        const bytes = await idbGet(t1, serverId);
        if (bytes) {
            _db = new _sql.Database(new Uint8Array(bytes));
            _seedDefaults = false;
        } else {
            _db = new _sql.Database();
            _db.run(SCHEMA_SQL);
            _db.run(`INSERT INTO meta(key,value) VALUES('family_id', ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value`, [serverId]);
            if (opts && opts.name) {
                _db.run(`INSERT INTO meta(key,value) VALUES('family_name', ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value`, [opts.name]);
            }
            _seedDefaults = true;
        }
        // Garante que o schema mais novo esta aplicado mesmo em DBs antigos.
        // Ordem: CREATE IF NOT EXISTS -> ALTER colunas -> indices que dependem delas.
        _db.run(SCHEMA_SQL);
        ensureSchemaColumns();
        ensurePostIndexes();
        await setCurrentFamilyId(serverId);
        await upsertFamily({ id: serverId, name: (opts && opts.name) || 'Familia', role: opts && opts.role });
        return { seedDefaults: _seedDefaults };
    }

    /** Adiciona colunas novas em tabelas antigas (SQLite nao altera via CREATE IF NOT EXISTS). */
    function ensureSchemaColumns() {
        if (!_db) return;
        const existing = rows(`PRAGMA table_info(transactions)`).map(c => c.name);
        for (const [col, typ] of TX_EXTRA_COLUMNS) {
            if (!existing.includes(col)) {
                run(`ALTER TABLE transactions ADD COLUMN ${col} ${typ}`);
            }
        }
    }

    /** Indices que usam colunas adicionadas via ALTER — so depois do ensureSchemaColumns. */
    function ensurePostIndexes() {
        if (!_db) return;
        run(`CREATE INDEX IF NOT EXISTS idx_tx_card ON transactions(credit_card_id)`);
        run(`CREATE INDEX IF NOT EXISTS idx_tx_inst_grp ON transactions(installment_group_id)`);
    }

    /** Aplica categorias padrao se a familia for nova e o pull nao trouxe nada. */
    async function seedDefaultsIfEmpty() {
        if (!_db || !_currentFamilyId) return;
        const r = one(`SELECT COUNT(1) AS c FROM categories WHERE deleted_at IS NULL`);
        if ((r && r.c) > 0) return;
        const fid = _currentFamilyId;
        const ts = nowMs();
        for (const c of DEFAULT_EXPENSE_CATEGORIES) {
            run(
                `INSERT INTO categories(id,family_id,name,type,icon,color,budget,sort_order,created_at,updated_at)
                 VALUES (?,?,?, 'expense', ?, ?, NULL, 0, ?, ?)`,
                [uid(), fid, c.name, c.icon, c.color, ts, ts]
            );
        }
        for (const c of DEFAULT_INCOME_CATEGORIES) {
            run(
                `INSERT INTO categories(id,family_id,name,type,icon,color,budget,sort_order,created_at,updated_at)
                 VALUES (?,?,?, 'income', ?, ?, NULL, 0, ?, ?)`,
                [uid(), fid, c.name, c.icon, c.color, ts, ts]
            );
        }
        await persist();
    }

    async function persist() {
        if (!_db || !_currentFamilyId) return;
        const bytes = _db.export();
        const t = idbTx(_idb, STORE_DBS, 'readwrite');
        await idbPut(t, bytes, _currentFamilyId);
        const tf = idbTx(_idb, STORE_FAMILIES, 'readwrite');
        const fam = await idbGet(tf, _currentFamilyId);
        if (fam) { fam.updatedAt = nowMs(); await idbPut(tf, fam); }
        scheduleSyncPush();
    }

    function exportCurrent() {
        if (!_db) throw new Error('Nenhuma familia aberta');
        return _db.export();
    }

    // ---- Settings (key/value app-wide) ----
    async function setAppSetting(key, value) {
        const t = idbTx(_idb, STORE_APP, 'readwrite');
        await idbPut(t, value, key);
    }
    async function getAppSetting(key) {
        const t = idbTx(_idb, STORE_APP, 'readonly');
        return idbGet(t, key);
    }

    // ---- Helpers SQL ----
    function rows(sql, params) {
        if (!_db) return [];
        const stmt = _db.prepare(sql);
        try {
            stmt.bind(params || []);
            const out = [];
            while (stmt.step()) out.push(stmt.getAsObject());
            return out;
        } finally { stmt.free(); }
    }
    function run(sql, params) { if (_db) _db.run(sql, params || []); }
    function one(sql, params) { const r = rows(sql, params); return r[0] || null; }

    function fid() {
        if (!_currentFamilyId) throw new Error('Familia nao aberta');
        return _currentFamilyId;
    }

    // ---- Members ----
    function membersList() {
        return rows(`SELECT * FROM members WHERE deleted_at IS NULL ORDER BY created_at ASC`);
    }
    async function memberCreate({ name, icon, color }) {
        const id = uid(); const ts = nowMs();
        run(
            `INSERT INTO members(id,family_id,name,icon,color,created_at,updated_at) VALUES (?,?,?,?,?,?,?)`,
            [id, fid(), name, icon || 'user', color || '#3FBF67', ts, ts]
        );
        await persist();
        return one(`SELECT * FROM members WHERE id=?`, [id]);
    }
    async function memberUpdate(id, { name, icon, color }) {
        run(
            `UPDATE members SET name=?, icon=?, color=?, updated_at=? WHERE id=?`,
            [name, icon || 'user', color || '#3FBF67', nowMs(), id]
        );
        await persist();
    }
    async function memberDelete(id) {
        const has = one(`SELECT 1 AS x FROM transactions   WHERE deleted_at IS NULL AND payer_id=? LIMIT 1`, [id])
                 || one(`SELECT 1 AS x FROM transaction_splits WHERE deleted_at IS NULL AND member_id=? LIMIT 1`, [id])
                 || one(`SELECT 1 AS x FROM transfers      WHERE deleted_at IS NULL AND (from_member_id=? OR to_member_id=?) LIMIT 1`, [id, id]);
        if (has) throw new Error('Existem transacoes vinculadas a este membro. Apague-as antes.');
        const ts = nowMs();
        run(`UPDATE members SET deleted_at=?, updated_at=? WHERE id=?`, [ts, ts, id]);
        await persist();
    }

    // ---- Categories ----
    function categoriesList(type) {
        if (type) return rows(`SELECT * FROM categories WHERE deleted_at IS NULL AND type=? ORDER BY sort_order ASC, created_at ASC`, [type]);
        return rows(`SELECT * FROM categories WHERE deleted_at IS NULL ORDER BY type, sort_order ASC, created_at ASC`);
    }
    async function categoryCreate({ name, type, icon, color, budget }) {
        const id = uid(); const ts = nowMs();
        run(
            `INSERT INTO categories(id,family_id,name,type,icon,color,budget,sort_order,created_at,updated_at) VALUES (?,?,?,?,?,?,?,0,?,?)`,
            [id, fid(), name, type, icon || 'help', color || '#3FBF67', budget == null ? null : Number(budget), ts, ts]
        );
        await persist();
        return one(`SELECT * FROM categories WHERE id=?`, [id]);
    }
    async function categoryUpdate(id, { name, type, icon, color, budget }) {
        run(
            `UPDATE categories SET name=?, type=?, icon=?, color=?, budget=?, updated_at=? WHERE id=?`,
            [name, type, icon || 'help', color || '#3FBF67', budget == null ? null : Number(budget), nowMs(), id]
        );
        await persist();
    }
    async function categoryDelete(id) {
        const ts = nowMs();
        run(`UPDATE transactions SET category_id=NULL, updated_at=? WHERE category_id=?`, [ts, id]);
        run(`UPDATE categories   SET deleted_at=?, updated_at=? WHERE id=?`, [ts, ts, id]);
        await persist();
    }

    // ---- Transactions ----
    function txGet(id) {
        const tx = one(`SELECT * FROM transactions WHERE id=? AND deleted_at IS NULL`, [id]);
        if (!tx) return null;
        tx.splits = rows(`SELECT * FROM transaction_splits WHERE transaction_id=? AND deleted_at IS NULL`, [id]);
        tx.tags = rows(
            `SELECT t.* FROM tags t
        INNER JOIN transaction_tags tt ON tt.tag_id=t.id AND tt.deleted_at IS NULL
             WHERE tt.transaction_id=? AND t.deleted_at IS NULL`,
            [id]
        );
        return tx;
    }
    function txList(filters) {
        const f = filters || {};
        const where = ['t.deleted_at IS NULL'];
        const params = [];
        if (f.type)        { where.push('t.type = ?');        params.push(f.type); }
        if (f.from)        { where.push('t.date >= ?');       params.push(f.from); }
        if (f.to)          { where.push('t.date <= ?');       params.push(f.to); }
        if (f.categoryId)  { where.push('t.category_id = ?'); params.push(f.categoryId); }
        if (f.memberId) {
            where.push(`(t.payer_id = ? OR EXISTS(SELECT 1 FROM transaction_splits s WHERE s.deleted_at IS NULL AND s.transaction_id=t.id AND s.member_id=?))`);
            params.push(f.memberId, f.memberId);
        }
        return rows(
            `SELECT t.* FROM transactions t WHERE ${where.join(' AND ')} ORDER BY t.date DESC, t.created_at DESC`,
            params
        );
    }

    function txAggregateByCategory(filters) {
        const f = filters || {};
        const where = ['t.deleted_at IS NULL', 't.category_id IS NOT NULL'];
        const params = [];
        if (f.type)        { where.push('t.type = ?');        params.push(f.type); }
        if (f.from)        { where.push('t.date >= ?');       params.push(f.from); }
        if (f.to)          { where.push('t.date <= ?');       params.push(f.to); }
        if (f.memberId) {
            const sql =
                `SELECT c.id AS category_id, c.name, c.icon, c.color,
                        SUM(
                            CASE
                                WHEN EXISTS (SELECT 1 FROM transaction_splits s WHERE s.deleted_at IS NULL AND s.transaction_id=t.id)
                                THEN COALESCE((SELECT SUM(s.share) FROM transaction_splits s
                                               WHERE s.deleted_at IS NULL AND s.transaction_id=t.id AND s.member_id=?), 0)
                                ELSE CASE WHEN t.payer_id=? THEN t.amount ELSE 0 END
                            END
                        ) AS total
                   FROM transactions t
              INNER JOIN categories c ON c.id = t.category_id AND c.deleted_at IS NULL
                  WHERE ${where.join(' AND ')}
               GROUP BY c.id
                 HAVING total > 0
               ORDER BY total DESC`;
            return rows(sql, [f.memberId, f.memberId, ...params]);
        }
        return rows(
            `SELECT c.id AS category_id, c.name, c.icon, c.color, SUM(t.amount) AS total
               FROM transactions t
          INNER JOIN categories c ON c.id = t.category_id AND c.deleted_at IS NULL
              WHERE ${where.join(' AND ')}
           GROUP BY c.id
             HAVING total > 0
           ORDER BY total DESC`,
            params
        );
    }

    function txTotal(filters) {
        const f = filters || {};
        const where = ['t.deleted_at IS NULL'];
        const params = [];
        if (f.type)        { where.push('t.type = ?');        params.push(f.type); }
        if (f.from)        { where.push('t.date >= ?');       params.push(f.from); }
        if (f.to)          { where.push('t.date <= ?');       params.push(f.to); }
        if (f.memberId) {
            const sql =
                `SELECT
                   SUM(
                     CASE
                       WHEN EXISTS (SELECT 1 FROM transaction_splits s WHERE s.deleted_at IS NULL AND s.transaction_id=t.id)
                       THEN COALESCE((SELECT SUM(s.share) FROM transaction_splits s
                                       WHERE s.deleted_at IS NULL AND s.transaction_id=t.id AND s.member_id=?), 0)
                       ELSE CASE WHEN t.payer_id=? THEN t.amount ELSE 0 END
                     END
                   ) AS total
                 FROM transactions t WHERE ${where.join(' AND ')}`;
            const r = one(sql, [f.memberId, f.memberId, ...params]);
            return Number(r && r.total) || 0;
        }
        const r = one(`SELECT SUM(t.amount) AS total FROM transactions t WHERE ${where.join(' AND ')}`, params);
        return Number(r && r.total) || 0;
    }

    function memberBalance(memberId, filters) {
        const f = filters || {};
        const txWhere = ['t.deleted_at IS NULL'];
        const trWhere = ['deleted_at IS NULL'];
        const params = [];
        if (f.from) { txWhere.push('t.date >= ?'); trWhere.push('date >= ?'); params.push(f.from); }
        if (f.to)   { txWhere.push('t.date <= ?'); trWhere.push('date <= ?'); params.push(f.to); }

        const incomeSQL = `
            SELECT COALESCE(SUM(
                CASE
                  WHEN EXISTS(SELECT 1 FROM transaction_splits s WHERE s.deleted_at IS NULL AND s.transaction_id=t.id)
                  THEN COALESCE((SELECT SUM(s.share) FROM transaction_splits s WHERE s.deleted_at IS NULL AND s.transaction_id=t.id AND s.member_id=?), 0)
                  ELSE CASE WHEN t.payer_id=? THEN t.amount ELSE 0 END
                END
            ),0) AS v
            FROM transactions t WHERE t.type='income' AND ${txWhere.join(' AND ')}`;
        const expenseSQL = `
            SELECT COALESCE(SUM(
                CASE
                  WHEN EXISTS(SELECT 1 FROM transaction_splits s WHERE s.deleted_at IS NULL AND s.transaction_id=t.id)
                  THEN COALESCE((SELECT SUM(s.share) FROM transaction_splits s WHERE s.deleted_at IS NULL AND s.transaction_id=t.id AND s.member_id=?), 0)
                  ELSE CASE WHEN t.payer_id=? THEN t.amount ELSE 0 END
                END
            ),0) AS v
            FROM transactions t WHERE t.type='expense' AND ${txWhere.join(' AND ')}`;
        const trWhereSQL = trWhere.join(' AND ');
        const transferOutSQL = `SELECT COALESCE(SUM(amount),0) AS v FROM transfers WHERE from_member_id=? AND ${trWhereSQL}`;
        const transferInSQL  = `SELECT COALESCE(SUM(amount),0) AS v FROM transfers WHERE to_member_id=?   AND ${trWhereSQL}`;

        const inc = one(incomeSQL,  [memberId, memberId, ...params]);
        const exp = one(expenseSQL, [memberId, memberId, ...params]);
        const tOut = one(transferOutSQL, [memberId, ...params]);
        const tIn  = one(transferInSQL,  [memberId, ...params]);
        return ((inc && inc.v) || 0) - ((exp && exp.v) || 0) + ((tIn && tIn.v) || 0) - ((tOut && tOut.v) || 0);
    }

    async function txCreate({ type, amount, payerId, categoryId, date, comment, splits, tags,
                              creditCardId, installmentGroupId, installmentNumber, installmentCount, purchaseDate }) {
        if (!payerId) throw new Error('Selecione quem pagou / recebeu (obrigatorio).');
        const id = uid(); const ts = nowMs();
        run(
            `INSERT INTO transactions(
                id,family_id,type,amount,payer_id,category_id,date,comment,
                credit_card_id,installment_group_id,installment_number,installment_count,purchase_date,
                created_at,updated_at
             ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
            [
                id, fid(), type, Number(amount), payerId, categoryId || null, date, comment || null,
                creditCardId || null, installmentGroupId || null,
                installmentNumber != null ? Number(installmentNumber) : null,
                installmentCount != null ? Number(installmentCount) : null,
                purchaseDate || null,
                ts, ts
            ]
        );
        if (Array.isArray(splits) && splits.length) {
            for (const s of splits) {
                run(
                    `INSERT INTO transaction_splits(id,family_id,transaction_id,member_id,share,percent,updated_at) VALUES (?,?,?,?,?,?,?)`,
                    [uid(), fid(), id, s.memberId, Number(s.share), s.percent != null ? Number(s.percent) : null, ts]
                );
            }
        }
        await _setTags(id, tags || []);
        await persist();
        return txGet(id);
    }

    async function txUpdate(id, { type, amount, payerId, categoryId, date, comment, splits, tags,
                                  creditCardId, installmentGroupId, installmentNumber, installmentCount, purchaseDate }) {
        const ts = nowMs();
        const cur = one(`SELECT * FROM transactions WHERE id=?`, [id]);
        run(
            `UPDATE transactions SET type=?, amount=?, payer_id=?, category_id=?, date=?, comment=?,
                credit_card_id=?, installment_group_id=?, installment_number=?, installment_count=?, purchase_date=?,
                updated_at=? WHERE id=?`,
            [
                type, Number(amount), payerId, categoryId || null, date, comment || null,
                creditCardId !== undefined ? (creditCardId || null) : (cur && cur.credit_card_id),
                installmentGroupId !== undefined ? (installmentGroupId || null) : (cur && cur.installment_group_id),
                installmentNumber !== undefined ? (installmentNumber != null ? Number(installmentNumber) : null) : (cur && cur.installment_number),
                installmentCount !== undefined ? (installmentCount != null ? Number(installmentCount) : null) : (cur && cur.installment_count),
                purchaseDate !== undefined ? (purchaseDate || null) : (cur && cur.purchase_date),
                ts, id
            ]
        );
        // soft-delete dos splits antigos
        run(`UPDATE transaction_splits SET deleted_at=?, updated_at=? WHERE transaction_id=? AND deleted_at IS NULL`, [ts, ts, id]);
        if (Array.isArray(splits) && splits.length) {
            for (const s of splits) {
                run(
                    `INSERT INTO transaction_splits(id,family_id,transaction_id,member_id,share,percent,updated_at) VALUES (?,?,?,?,?,?,?)`,
                    [uid(), fid(), id, s.memberId, Number(s.share), s.percent != null ? Number(s.percent) : null, ts]
                );
            }
        }
        await _setTags(id, tags || []);
        await persist();
    }

    async function txDelete(id, { deleteGroup } = {}) {
        const ts = nowMs();
        const tx = one(`SELECT * FROM transactions WHERE id=?`, [id]);
        const ids = [];
        if (deleteGroup && tx && tx.installment_group_id) {
            const group = rows(
                `SELECT id FROM transactions WHERE installment_group_id=? AND deleted_at IS NULL`,
                [tx.installment_group_id]
            );
            for (const g of group) ids.push(g.id);
        } else {
            ids.push(id);
        }
        for (const tid of ids) {
            run(`UPDATE transaction_tags    SET deleted_at=?, updated_at=? WHERE transaction_id=? AND deleted_at IS NULL`, [ts, ts, tid]);
            run(`UPDATE transaction_splits  SET deleted_at=?, updated_at=? WHERE transaction_id=? AND deleted_at IS NULL`, [ts, ts, tid]);
            run(`UPDATE transactions        SET deleted_at=?, updated_at=? WHERE id=?`, [ts, ts, tid]);
        }
        await persist();
        return { deleted: ids.length };
    }

    // ---- Credit cards + installments ----
    function cardsList() {
        return rows(`SELECT * FROM credit_cards WHERE deleted_at IS NULL ORDER BY name ASC`);
    }
    function cardGet(id) {
        return one(`SELECT * FROM credit_cards WHERE id=? AND deleted_at IS NULL`, [id]);
    }
    async function cardCreate({ name, dueDay, closingDay, color, icon }) {
        const d = Number(dueDay), c = Number(closingDay);
        if (!name || !name.trim()) throw new Error('Informe o nome do cartao.');
        if (!Number.isInteger(d) || d < 1 || d > 31) throw new Error('Dia de vencimento invalido (1-31).');
        if (!Number.isInteger(c) || c < 1 || c > 31) throw new Error('Dia de virada da fatura invalido (1-31).');
        const id = uid(); const ts = nowMs();
        run(
            `INSERT INTO credit_cards(id,family_id,name,due_day,closing_day,color,icon,created_at,updated_at)
             VALUES (?,?,?,?,?,?,?,?,?)`,
            [id, fid(), name.trim(), d, c, color || '#3a86ff', icon || 'card', ts, ts]
        );
        await persist();
        return cardGet(id);
    }
    async function cardUpdate(id, { name, dueDay, closingDay, color, icon }) {
        const d = Number(dueDay), c = Number(closingDay);
        if (!name || !name.trim()) throw new Error('Informe o nome do cartao.');
        if (!Number.isInteger(d) || d < 1 || d > 31) throw new Error('Dia de vencimento invalido (1-31).');
        if (!Number.isInteger(c) || c < 1 || c > 31) throw new Error('Dia de virada da fatura invalido (1-31).');
        run(
            `UPDATE credit_cards SET name=?, due_day=?, closing_day=?, color=?, icon=?, updated_at=? WHERE id=?`,
            [name.trim(), d, c, color || '#3a86ff', icon || 'card', nowMs(), id]
        );
        await persist();
    }
    async function cardDelete(id) {
        const has = one(
            `SELECT 1 AS x FROM transactions WHERE deleted_at IS NULL AND credit_card_id=? LIMIT 1`,
            [id]
        );
        if (has) throw new Error('Existem compras neste cartao. Apague-as antes.');
        const ts = nowMs();
        run(`UPDATE credit_cards SET deleted_at=?, updated_at=? WHERE id=?`, [ts, ts, id]);
        await persist();
    }

    /** Dia do mes limitado ao ultimo dia valido (ex.: 31 em fevereiro -> 28/29). */
    function _clampDay(year, month0, day) {
        const last = new Date(year, month0 + 1, 0).getDate();
        return Math.min(day, last);
    }
    function _isoFromYMD(year, month0, day) {
        const d = _clampDay(year, month0, day);
        const m = String(month0 + 1).padStart(2, '0');
        const dd = String(d).padStart(2, '0');
        return `${year}-${m}-${dd}`;
    }
    function _addMonthsYMD(year, month0, day, n) {
        const dt = new Date(year, month0 + n, 1);
        return { year: dt.getFullYear(), month0: dt.getMonth(), day };
    }

    /**
     * Calcula a data de vencimento da 1a parcela a partir da data da compra
     * e dos dias de fechamento/vencimento do cartao.
     * Regra: compra apos o dia de fechamento cai na proxima fatura.
     * Se vencimento <= fechamento (ex.: fecha 25, vence 5), o vencimento
     * fica no mes seguinte ao mes de fechamento.
     */
    function firstDueDate(purchaseDate, closingDay, dueDay) {
        const parts = String(purchaseDate || '').split('-').map(Number);
        let year = parts[0], month0 = (parts[1] || 1) - 1;
        const day = parts[2] || 1;
        const close = Number(closingDay);
        const due = Number(dueDay);

        if (day > close) {
            const n = _addMonthsYMD(year, month0, day, 1);
            year = n.year; month0 = n.month0;
        }
        if (due <= close) {
            const n = _addMonthsYMD(year, month0, day, 1);
            year = n.year; month0 = n.month0;
        }
        return _isoFromYMD(year, month0, due);
    }

    function installmentDueDates(purchaseDate, closingDay, dueDay, count) {
        const first = firstDueDate(purchaseDate, closingDay, dueDay);
        const parts = first.split('-').map(Number);
        let year = parts[0], month0 = (parts[1] || 1) - 1;
        const day = parts[2] || 1;
        const out = [];
        for (let i = 0; i < count; i++) {
            const cur = _addMonthsYMD(year, month0, day, i);
            out.push(_isoFromYMD(cur.year, cur.month0, day));
        }
        return out;
    }

    function splitInstallmentAmounts(total, count) {
        const cents = Math.round(Number(total) * 100);
        const n = Math.max(1, Number(count) || 1);
        const base = Math.floor(cents / n);
        const amounts = Array(n).fill(base);
        let rem = cents - base * n;
        for (let i = 0; i < rem; i++) amounts[i] += 1;
        return amounts.map(c => c / 100);
    }

    /**
     * Cria N despesas (uma por parcela) com datas = vencimentos da fatura.
     * amount = valor TOTAL da compra. purchaseDate = dia da compra.
     */
    async function txCreateInstallments({
        amount, payerId, categoryId, purchaseDate, comment, splits, tags,
        creditCardId, installmentCount
    }) {
        if (!payerId) throw new Error('Selecione quem pagou (obrigatorio).');
        if (!creditCardId) throw new Error('Selecione o cartao.');
        const card = cardGet(creditCardId);
        if (!card) throw new Error('Cartao nao encontrado.');
        const count = Math.max(1, Math.min(48, Math.floor(Number(installmentCount) || 1)));
        const total = Number(amount);
        if (!(total > 0)) throw new Error('Informe um valor valido.');

        const dates = installmentDueDates(purchaseDate, card.closing_day, card.due_day, count);
        const amounts = splitInstallmentAmounts(total, count);
        const groupId = uid();
        const created = [];

        // Evita persist() N vezes: cria tudo e persiste uma vez no final
        const ts = nowMs();
        const familyId = fid();
        for (let i = 0; i < count; i++) {
            const id = uid();
            const amt = amounts[i];
            run(
                `INSERT INTO transactions(
                    id,family_id,type,amount,payer_id,category_id,date,comment,
                    credit_card_id,installment_group_id,installment_number,installment_count,purchase_date,
                    created_at,updated_at
                 ) VALUES (?,?, 'expense', ?,?,?,?,?,?,?,?,?,?,?,?)`,
                [
                    id, familyId, amt, payerId, categoryId || null, dates[i], comment || null,
                    creditCardId, groupId, i + 1, count, purchaseDate,
                    ts, ts
                ]
            );
            if (Array.isArray(splits) && splits.length) {
                for (const s of splits) {
                    const share = Math.round((Number(s.share) / total) * amt * 100) / 100;
                    run(
                        `INSERT INTO transaction_splits(id,family_id,transaction_id,member_id,share,percent,updated_at) VALUES (?,?,?,?,?,?,?)`,
                        [uid(), familyId, id, s.memberId, share, s.percent != null ? Number(s.percent) : null, ts]
                    );
                }
            }
            // tags sem await persist intermediario
            for (const raw of (tags || [])) {
                const name = String(raw || '').trim();
                if (!name) continue;
                let t = one(`SELECT * FROM tags WHERE name=? AND deleted_at IS NULL`, [name]);
                if (!t) {
                    const tid = uid();
                    run(`INSERT INTO tags(id,family_id,name,updated_at) VALUES(?,?,?,?)`, [tid, familyId, name, ts]);
                    t = { id: tid, name };
                }
                const existing = one(`SELECT id FROM transaction_tags WHERE transaction_id=? AND tag_id=?`, [id, t.id]);
                if (existing) {
                    run(`UPDATE transaction_tags SET deleted_at=NULL, updated_at=? WHERE id=?`, [ts, existing.id]);
                } else {
                    run(`INSERT INTO transaction_tags(id,family_id,transaction_id,tag_id,updated_at) VALUES(?,?,?,?,?)`,
                        [uid(), familyId, id, t.id, ts]);
                }
            }
            created.push(id);
        }
        await persist();
        return { groupId, ids: created, dates, amounts };
    }

    function previewInstallments(purchaseDate, creditCardId, installmentCount, amount) {
        const card = cardGet(creditCardId);
        if (!card) return [];
        const count = Math.max(1, Math.min(48, Math.floor(Number(installmentCount) || 1)));
        const dates = installmentDueDates(purchaseDate, card.closing_day, card.due_day, count);
        const amounts = splitInstallmentAmounts(amount || 0, count);
        return dates.map((date, i) => ({
            number: i + 1,
            count,
            date,
            amount: amounts[i]
        }));
    }

    async function _setTags(transactionId, names) {
        const ts = nowMs();
        run(`UPDATE transaction_tags SET deleted_at=?, updated_at=? WHERE transaction_id=? AND deleted_at IS NULL`, [ts, ts, transactionId]);
        for (const raw of names) {
            const name = String(raw || '').trim();
            if (!name) continue;
            let t = one(`SELECT * FROM tags WHERE name=? AND deleted_at IS NULL`, [name]);
            if (!t) {
                const id = uid();
                run(`INSERT INTO tags(id,family_id,name,updated_at) VALUES(?,?,?,?)`, [id, fid(), name, ts]);
                t = { id, name };
            }
            // Reaproveita link existente (se foi soft-deleted) via UNIQUE(transaction_id, tag_id)
            const existing = one(`SELECT id FROM transaction_tags WHERE transaction_id=? AND tag_id=?`, [transactionId, t.id]);
            if (existing) {
                run(`UPDATE transaction_tags SET deleted_at=NULL, updated_at=? WHERE id=?`, [ts, existing.id]);
            } else {
                run(`INSERT INTO transaction_tags(id,family_id,transaction_id,tag_id,updated_at) VALUES(?,?,?,?,?)`,
                    [uid(), fid(), transactionId, t.id, ts]);
            }
        }
    }

    function tagsList() {
        return rows(`SELECT * FROM tags WHERE deleted_at IS NULL ORDER BY name ASC`);
    }

    // ---- Transfers ----
    function transfersList() {
        return rows(
            `SELECT tr.*, mf.name AS from_name, mt.name AS to_name
               FROM transfers tr
          LEFT JOIN members mf ON mf.id = tr.from_member_id
          LEFT JOIN members mt ON mt.id = tr.to_member_id
              WHERE tr.deleted_at IS NULL
           ORDER BY tr.date DESC, tr.created_at DESC`
        );
    }
    async function transferCreate({ fromId, toId, amount, date, comment }) {
        if (!fromId || !toId || fromId === toId) throw new Error('Selecione duas pessoas distintas.');
        const id = uid(); const ts = nowMs();
        run(
            `INSERT INTO transfers(id,family_id,from_member_id,to_member_id,amount,date,comment,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)`,
            [id, fid(), fromId, toId, Number(amount), date, comment || null, ts, ts]
        );
        await persist();
        return one(`SELECT * FROM transfers WHERE id=?`, [id]);
    }
    async function transferDelete(id) {
        const ts = nowMs();
        run(`UPDATE transfers SET deleted_at=?, updated_at=? WHERE id=?`, [ts, ts, id]);
        await persist();
    }

    // ============================================================
    // SYNC: pull/push contra /api/sync
    // ============================================================
    let _syncTimer = null;
    let _syncing = false;
    let _syncListeners = [];

    function onSync(cb) { _syncListeners.push(cb); return () => { _syncListeners = _syncListeners.filter(x => x !== cb); }; }
    function emitSync(state) { _syncListeners.forEach(cb => { try { cb(state); } catch {} }); }

    function scheduleSyncPush() {
        if (_syncTimer) clearTimeout(_syncTimer);
        _syncTimer = setTimeout(() => { _syncTimer = null; syncPush().catch(e => console.warn('sync push falhou', e)); }, 1500);
    }

    async function getLastPulledAt(familyId) {
        const fam = await getFamily(familyId);
        return (fam && fam.lastPulledAt) || 0;
    }
    async function setLastPulledAt(familyId, ts) {
        const fam = await getFamily(familyId);
        if (fam) {
            fam.lastPulledAt = ts;
            const t = idbTx(_idb, STORE_FAMILIES, 'readwrite');
            await idbPut(t, fam);
        }
    }

    async function syncPull(familyId) {
        const fId = familyId || _currentFamilyId;
        if (!fId) return { ok: false, reason: 'sem_familia' };
        const since = await getLastPulledAt(fId);
        emitSync({ phase: 'pull', running: true });
        let res;
        try {
            res = await fetch(`/api/sync?familyId=${encodeURIComponent(fId)}&since=${since}`, { credentials: 'include' });
        } catch (e) {
            emitSync({ phase: 'pull', running: false, error: 'offline' });
            return { ok: false, reason: 'offline' };
        }
        if (!res.ok) {
            emitSync({ phase: 'pull', running: false, error: 'http_' + res.status });
            return { ok: false, reason: 'http_' + res.status };
        }
        const data = await res.json();
        // Aplica somente se o banco aberto for o da familia certa
        if (_currentFamilyId === fId && _db) {
            applyServerChanges(data.changes || {});
            await persist();
        }
        await setLastPulledAt(fId, data.now);
        emitSync({ phase: 'pull', running: false, applied: countChanges(data.changes) });
        return { ok: true, applied: countChanges(data.changes), now: data.now };
    }

    function countChanges(changes) {
        if (!changes) return 0;
        let n = 0;
        for (const k of Object.keys(changes)) n += (changes[k] || []).length;
        return n;
    }

    function applyServerChanges(changes) {
        for (const t of Object.keys(SYNC_TABLES)) {
            const list = changes[t] || [];
            const cols = SYNC_TABLES[t];
            for (const row of list) {
                const existing = one(`SELECT updated_at FROM ${t} WHERE id=?`, [row.id]);
                const ts = Number(row.updated_at) || 0;
                if (existing && Number(existing.updated_at) >= ts) continue;
                const placeholders = cols.map(() => '?').join(',');
                const args = cols.map(c => row[c] === undefined ? null : row[c]);
                if (existing) {
                    const sets = cols.filter(c => c !== 'id').map(c => `${c}=?`).join(',');
                    const vals = cols.filter(c => c !== 'id').map(c => row[c] === undefined ? null : row[c]);
                    run(`UPDATE ${t} SET ${sets} WHERE id=?`, [...vals, row.id]);
                } else {
                    run(`INSERT INTO ${t}(${cols.join(',')}) VALUES(${placeholders})`, args);
                }
            }
        }
    }

    async function syncPush(familyId) {
        const fId = familyId || _currentFamilyId;
        if (!fId || !_db) return { ok: false };
        if (_syncing) return { ok: false, reason: 'busy' };
        _syncing = true;
        const since = await getLastPulledAt(fId);
        const changes = {};
        for (const t of Object.keys(SYNC_TABLES)) {
            const cols = SYNC_TABLES[t];
            // envia tudo que foi modificado depois do ultimo pull (inclusive itens
            // novos com updated_at = agora). O servidor faz LWW.
            changes[t] = rows(`SELECT ${cols.join(',')} FROM ${t} WHERE updated_at > ?`, [since]);
        }
        const total = countChanges(changes);
        if (!total) { _syncing = false; return { ok: true, pushed: 0 }; }
        emitSync({ phase: 'push', running: true, count: total });
        let res;
        try {
            res = await fetch(`/api/sync?familyId=${encodeURIComponent(fId)}`, {
                method: 'POST',
                credentials: 'include',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ changes })
            });
        } catch (e) {
            _syncing = false;
            emitSync({ phase: 'push', running: false, error: 'offline' });
            return { ok: false, reason: 'offline' };
        }
        _syncing = false;
        if (!res.ok) {
            emitSync({ phase: 'push', running: false, error: 'http_' + res.status });
            return { ok: false, reason: 'http_' + res.status };
        }
        const data = await res.json();
        // Atualiza marca de ultimo pull para o "now" do servidor pos-push para
        // evitar reenviar os mesmos itens no proximo push.
        await setLastPulledAt(fId, data.now);
        emitSync({ phase: 'push', running: false, applied: data.applied, skipped: data.skipped });
        return { ok: true, ...data };
    }

    async function syncFull(familyId) {
        const r1 = await syncPull(familyId);
        const r2 = await syncPush(familyId);
        return { pull: r1, push: r2 };
    }

    // ---- Public ----
    global.FinDB = {
        init,
        // familias
        listFamilies, getCurrentFamilyId, setCurrentFamilyId,
        getFamily, upsertFamily, removeLocalFamily,
        openFamily, exportCurrent, seedDefaultsIfEmpty,
        // settings
        getAppSetting, setAppSetting,
        // entidades
        members:    { list: membersList, create: memberCreate, update: memberUpdate, remove: memberDelete },
        categories: { list: categoriesList, create: categoryCreate, update: categoryUpdate, remove: categoryDelete },
        cards:      { list: cardsList, get: cardGet, create: cardCreate, update: cardUpdate, remove: cardDelete },
        tx:         { list: txList, get: txGet, create: txCreate, update: txUpdate, remove: txDelete,
                      createInstallments: txCreateInstallments, previewInstallments,
                      firstDueDate, installmentDueDates,
                      aggregateByCategory: txAggregateByCategory, total: txTotal, balance: memberBalance },
        tags:       { list: tagsList },
        transfers:  { list: transfersList, create: transferCreate, remove: transferDelete },
        // util
        persist,
        // sync
        sync: { pull: syncPull, push: syncPush, full: syncFull, schedulePush: scheduleSyncPush, on: onSync }
    };
})(window);
