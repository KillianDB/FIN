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
    const STORE_FAMILIES = 'families';   // {id, name, role?, ownerId?, memberId?, createdAt, updatedAt, lastPulledAt, lastPushedAt}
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
    // Servido do proprio dominio (mesmo caminho do preload no index.html e do service worker).
    const SQLJS_BASE = '/vendor/sql.js-1.10.3/';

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
            id                TEXT PRIMARY KEY,
            family_id         TEXT NOT NULL,
            name              TEXT NOT NULL,
            icon              TEXT,
            color             TEXT,
            avatar            TEXT,
            kind              TEXT NOT NULL DEFAULT 'adult',
            login_enabled     INTEGER NOT NULL DEFAULT 1,
            allowance_amount  REAL,
            allowance_day     INTEGER,
            default_split_percent REAL,
            created_at        INTEGER NOT NULL,
            updated_at        INTEGER NOT NULL,
            deleted_at        INTEGER
        );
        CREATE TABLE IF NOT EXISTS bank_accounts (
            id                    TEXT PRIMARY KEY,
            family_id             TEXT NOT NULL,
            member_id             TEXT NOT NULL,
            name                  TEXT NOT NULL,
            icon                  TEXT,
            color                 TEXT,
            kind                  TEXT NOT NULL DEFAULT 'bank',
            parent_account_id     TEXT,
            asset_type            TEXT,
            initial_balance       REAL,
            initial_balance_date  TEXT,
            created_at            INTEGER NOT NULL,
            updated_at            INTEGER NOT NULL,
            deleted_at            INTEGER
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
            account_id           TEXT,
            category_id          TEXT,
            date                 TEXT NOT NULL,
            comment              TEXT,
            credit_card_id       TEXT,
            installment_group_id TEXT,
            installment_number   INTEGER,
            installment_count    INTEGER,
            purchase_date        TEXT,
            created_by_user_id   TEXT,
            transfer_id          TEXT,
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
        CREATE TABLE IF NOT EXISTS credit_card_members (
            id              TEXT PRIMARY KEY,
            family_id       TEXT NOT NULL,
            credit_card_id  TEXT NOT NULL,
            member_id       TEXT NOT NULL,
            updated_at      INTEGER NOT NULL,
            deleted_at      INTEGER,
            UNIQUE (credit_card_id, member_id)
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
            id               TEXT PRIMARY KEY,
            family_id        TEXT NOT NULL,
            from_member_id   TEXT NOT NULL,
            to_member_id     TEXT NOT NULL,
            from_account_id  TEXT,
            to_account_id    TEXT,
            amount           REAL NOT NULL,
            date             TEXT NOT NULL,
            comment          TEXT,
            created_at       INTEGER NOT NULL,
            updated_at       INTEGER NOT NULL,
            deleted_at       INTEGER
        );
        CREATE TABLE IF NOT EXISTS family_settings (
            id                TEXT PRIMARY KEY,
            family_id         TEXT NOT NULL,
            gamification_mode TEXT NOT NULL DEFAULT 'coop_board',
            mascot_stage      INTEGER NOT NULL DEFAULT 0,
            updated_at        INTEGER NOT NULL,
            deleted_at        INTEGER
        );
        CREATE TABLE IF NOT EXISTS member_stats (
            id             TEXT PRIMARY KEY,
            family_id      TEXT NOT NULL,
            member_id      TEXT NOT NULL,
            xp             INTEGER NOT NULL DEFAULT 0,
            level          INTEGER NOT NULL DEFAULT 1,
            coins          INTEGER NOT NULL DEFAULT 0,
            streak_current INTEGER NOT NULL DEFAULT 0,
            streak_best    INTEGER NOT NULL DEFAULT 0,
            week_points    INTEGER NOT NULL DEFAULT 0,
            week_key       TEXT,
            updated_at     INTEGER NOT NULL,
            deleted_at     INTEGER
        );
        CREATE TABLE IF NOT EXISTS xp_events (
            id         TEXT PRIMARY KEY,
            family_id  TEXT NOT NULL,
            member_id  TEXT NOT NULL,
            source     TEXT NOT NULL,
            ref_id     TEXT,
            points     INTEGER NOT NULL DEFAULT 0,
            coins      INTEGER NOT NULL DEFAULT 0,
            date       TEXT NOT NULL,
            created_at INTEGER NOT NULL,
            updated_at INTEGER NOT NULL,
            deleted_at INTEGER
        );
        CREATE TABLE IF NOT EXISTS badges (
            id         TEXT PRIMARY KEY,
            family_id  TEXT NOT NULL,
            code       TEXT NOT NULL,
            title      TEXT NOT NULL,
            icon       TEXT,
            rule_hint  TEXT,
            updated_at INTEGER NOT NULL,
            deleted_at INTEGER
        );
        CREATE TABLE IF NOT EXISTS member_badges (
            id         TEXT PRIMARY KEY,
            family_id  TEXT NOT NULL,
            member_id  TEXT NOT NULL,
            badge_code TEXT NOT NULL,
            earned_at  INTEGER NOT NULL,
            updated_at INTEGER NOT NULL,
            deleted_at INTEGER
        );
        CREATE TABLE IF NOT EXISTS reward_catalog (
            id          TEXT PRIMARY KEY,
            family_id   TEXT NOT NULL,
            code        TEXT NOT NULL,
            kind        TEXT NOT NULL,
            title       TEXT NOT NULL,
            cost_coins  INTEGER NOT NULL DEFAULT 0,
            min_level   INTEGER NOT NULL DEFAULT 1,
            unlock_rule TEXT,
            payload     TEXT,
            sort_order  INTEGER DEFAULT 0,
            updated_at  INTEGER NOT NULL,
            deleted_at  INTEGER
        );
        CREATE TABLE IF NOT EXISTS member_inventory (
            id          TEXT PRIMARY KEY,
            family_id   TEXT NOT NULL,
            member_id   TEXT NOT NULL,
            reward_code TEXT NOT NULL,
            source      TEXT NOT NULL DEFAULT 'shop',
            acquired_at INTEGER NOT NULL,
            updated_at  INTEGER NOT NULL,
            deleted_at  INTEGER
        );
        CREATE TABLE IF NOT EXISTS member_loadout (
            id          TEXT PRIMARY KEY,
            family_id   TEXT NOT NULL,
            member_id   TEXT NOT NULL,
            slot        TEXT NOT NULL,
            reward_code TEXT,
            updated_at  INTEGER NOT NULL,
            deleted_at  INTEGER
        );
        CREATE TABLE IF NOT EXISTS goals (
            id             TEXT PRIMARY KEY,
            family_id      TEXT NOT NULL,
            title          TEXT NOT NULL,
            target_amount  REAL NOT NULL,
            current_amount REAL NOT NULL DEFAULT 0,
            member_id      TEXT,
            deadline       TEXT,
            status         TEXT NOT NULL DEFAULT 'open',
            created_at     INTEGER NOT NULL,
            updated_at     INTEGER NOT NULL,
            deleted_at     INTEGER
        );
        CREATE TABLE IF NOT EXISTS goal_contributions (
            id          TEXT PRIMARY KEY,
            family_id   TEXT NOT NULL,
            goal_id     TEXT NOT NULL,
            member_id   TEXT,
            amount      REAL NOT NULL,
            date        TEXT NOT NULL,
            comment     TEXT,
            transfer_id TEXT,
            created_at  INTEGER NOT NULL,
            updated_at  INTEGER NOT NULL,
            deleted_at  INTEGER
        );
        CREATE TABLE IF NOT EXISTS missions (
            id                 TEXT PRIMARY KEY,
            family_id          TEXT NOT NULL,
            title              TEXT NOT NULL,
            description        TEXT,
            xp_reward          INTEGER NOT NULL DEFAULT 15,
            coins_reward       INTEGER NOT NULL DEFAULT 5,
            money_reward       REAL,
            reward_code        TEXT,
            assigned_member_id TEXT NOT NULL,
            created_by_user_id TEXT,
            status             TEXT NOT NULL DEFAULT 'open',
            due_date           TEXT,
            created_at         INTEGER NOT NULL,
            updated_at         INTEGER NOT NULL,
            deleted_at         INTEGER
        );
        CREATE TABLE IF NOT EXISTS family_challenges (
            id             TEXT PRIMARY KEY,
            family_id      TEXT NOT NULL,
            code           TEXT NOT NULL,
            title          TEXT NOT NULL,
            description    TEXT,
            target_value   INTEGER NOT NULL DEFAULT 7,
            progress_value INTEGER NOT NULL DEFAULT 0,
            status         TEXT NOT NULL DEFAULT 'active',
            starts_on      TEXT,
            ends_on        TEXT,
            reward_code    TEXT,
            created_at     INTEGER NOT NULL,
            updated_at     INTEGER NOT NULL,
            deleted_at     INTEGER
        );
        -- Orcamento pessoal: owner_user_id = usuario dono; visibility = 'private' | 'family'.
        -- O servidor so entrega ao restante da familia o que estiver 'family'.
        CREATE TABLE IF NOT EXISTS personal_budgets (
            id             TEXT PRIMARY KEY,
            family_id      TEXT NOT NULL,
            owner_user_id  TEXT NOT NULL,
            member_id      TEXT NOT NULL,
            monthly_income REAL NOT NULL DEFAULT 0,
            visibility     TEXT NOT NULL DEFAULT 'private',
            start_month    TEXT,
            created_at     INTEGER NOT NULL,
            updated_at     INTEGER NOT NULL,
            deleted_at     INTEGER
        );
        CREATE TABLE IF NOT EXISTS personal_budget_items (
            id             TEXT PRIMARY KEY,
            family_id      TEXT NOT NULL,
            budget_id      TEXT NOT NULL,
            owner_user_id  TEXT NOT NULL,
            category_id    TEXT NOT NULL,
            percent        REAL NOT NULL DEFAULT 0,
            visibility     TEXT NOT NULL DEFAULT 'private',
            updated_at     INTEGER NOT NULL,
            deleted_at     INTEGER
        );
        CREATE INDEX IF NOT EXISTS idx_pbudgets_owner ON personal_budgets(owner_user_id);
        CREATE INDEX IF NOT EXISTS idx_pbitems_budget ON personal_budget_items(budget_id);
        CREATE INDEX IF NOT EXISTS idx_tx_date     ON transactions(date);
        CREATE INDEX IF NOT EXISTS idx_tx_payer    ON transactions(payer_id);
        CREATE INDEX IF NOT EXISTS idx_tx_category ON transactions(category_id);
        CREATE INDEX IF NOT EXISTS idx_split_tx    ON transaction_splits(transaction_id);
        CREATE INDEX IF NOT EXISTS idx_split_mem   ON transaction_splits(member_id);
        CREATE INDEX IF NOT EXISTS idx_tx_updated  ON transactions(updated_at);
        CREATE INDEX IF NOT EXISTS idx_mem_updated ON members(updated_at);
        CREATE INDEX IF NOT EXISTS idx_cat_updated ON categories(updated_at);
        CREATE INDEX IF NOT EXISTS idx_card_updated ON credit_cards(updated_at);
        CREATE INDEX IF NOT EXISTS idx_card_mem_updated ON credit_card_members(updated_at);
        CREATE INDEX IF NOT EXISTS idx_card_mem_card ON credit_card_members(credit_card_id);
        CREATE INDEX IF NOT EXISTS idx_card_mem_member ON credit_card_members(member_id);
        CREATE INDEX IF NOT EXISTS idx_bank_acc_updated ON bank_accounts(updated_at);
        CREATE INDEX IF NOT EXISTS idx_bank_acc_member ON bank_accounts(member_id);
    `;

    // Tabelas e colunas usadas no sync (precisam casar com api/_lib/schema.mjs SYNC_TABLES)
    const SYNC_TABLES = {
        members: [
            'id','family_id','name','icon','color','avatar','kind','login_enabled','allowance_amount','allowance_day',
            'default_split_percent',
            'created_at','updated_at','deleted_at'
        ],
        bank_accounts: [
            'id','family_id','member_id','name','icon','color',
            'kind','parent_account_id','asset_type',
            'initial_balance','initial_balance_date',
            'created_at','updated_at','deleted_at'
        ],
        categories: ['id','family_id','name','type','icon','color','budget','sort_order','created_at','updated_at','deleted_at'],
        transactions: [
            'id','family_id','type','amount','payer_id','account_id','category_id','date','comment',
            'credit_card_id','installment_group_id','installment_number','installment_count','purchase_date',
            'created_by_user_id','transfer_id',
            'created_at','updated_at','deleted_at'
        ],
        transaction_splits: ['id','family_id','transaction_id','member_id','share','percent','updated_at','deleted_at'],
        tags: ['id','family_id','name','updated_at','deleted_at'],
        transaction_tags: ['id','family_id','transaction_id','tag_id','updated_at','deleted_at'],
        transfers: [
            'id','family_id','from_member_id','to_member_id','from_account_id','to_account_id',
            'amount','date','comment','created_at','updated_at','deleted_at'
        ],
        credit_cards: ['id','family_id','name','due_day','closing_day','color','icon','created_at','updated_at','deleted_at'],
        credit_card_members: ['id','family_id','credit_card_id','member_id','updated_at','deleted_at'],
        family_settings: ['id','family_id','gamification_mode','mascot_stage','updated_at','deleted_at'],
        member_stats: [
            'id','family_id','member_id','xp','level','coins','streak_current','streak_best','week_points','week_key',
            'updated_at','deleted_at'
        ],
        xp_events: [
            'id','family_id','member_id','source','ref_id','points','coins','date','created_at','updated_at','deleted_at'
        ],
        badges: ['id','family_id','code','title','icon','rule_hint','updated_at','deleted_at'],
        member_badges: ['id','family_id','member_id','badge_code','earned_at','updated_at','deleted_at'],
        reward_catalog: [
            'id','family_id','code','kind','title','cost_coins','min_level','unlock_rule','payload','sort_order',
            'updated_at','deleted_at'
        ],
        member_inventory: [
            'id','family_id','member_id','reward_code','source','acquired_at','updated_at','deleted_at'
        ],
        member_loadout: ['id','family_id','member_id','slot','reward_code','updated_at','deleted_at'],
        goals: [
            'id','family_id','title','target_amount','current_amount','member_id','deadline','status',
            'created_at','updated_at','deleted_at'
        ],
        goal_contributions: [
            'id','family_id','goal_id','member_id','amount','date','comment','transfer_id',
            'created_at','updated_at','deleted_at'
        ],
        missions: [
            'id','family_id','title','description','xp_reward','coins_reward','money_reward','reward_code',
            'assigned_member_id','created_by_user_id','status','due_date','created_at','updated_at','deleted_at'
        ],
        family_challenges: [
            'id','family_id','code','title','description','target_value','progress_value','status',
            'starts_on','ends_on','reward_code','created_at','updated_at','deleted_at'
        ],
        personal_budgets: [
            'id','family_id','owner_user_id','member_id','monthly_income','visibility','start_month',
            'created_at','updated_at','deleted_at'
        ],
        personal_budget_items: [
            'id','family_id','budget_id','owner_user_id','category_id','percent','visibility','updated_at','deleted_at'
        ]
    };

    const EXTRA_COLUMNS = {
        transactions: [
            ['credit_card_id', 'TEXT'],
            ['installment_group_id', 'TEXT'],
            ['installment_number', 'INTEGER'],
            ['installment_count', 'INTEGER'],
            ['purchase_date', 'TEXT'],
            ['created_by_user_id', 'TEXT'],
            ['account_id', 'TEXT'],
            ['transfer_id', 'TEXT']
        ],
        transfers: [
            ['from_account_id', 'TEXT'],
            ['to_account_id', 'TEXT']
        ],
        bank_accounts: [
            ['initial_balance', 'REAL'],
            ['initial_balance_date', 'TEXT'],
            ['kind', "TEXT NOT NULL DEFAULT 'bank'"],
            ['parent_account_id', 'TEXT'],
            ['asset_type', 'TEXT']
        ],
        members: [
            ['kind', "TEXT NOT NULL DEFAULT 'adult'"],
            ['login_enabled', 'INTEGER NOT NULL DEFAULT 1'],
            ['allowance_amount', 'REAL'],
            ['allowance_day', 'INTEGER'],
            ['avatar', 'TEXT'],
            ['default_split_percent', 'REAL']
        ]
    };

    const DEFAULT_BADGES = [
        { code: 'first_tx', title: 'Primeiro passo', icon: 'star', rule_hint: 'Registrou a 1a transacao' },
        { code: 'streak_7', title: 'Semana firme', icon: 'fire', rule_hint: '7 dias seguidos registrando' },
        { code: 'budget_hero', title: 'No azul', icon: 'shield', rule_hint: 'Ficou sob orcamento' },
        { code: 'goal_50', title: 'Meio caminho', icon: 'flag', rule_hint: 'Meta em 50%' },
        { code: 'goal_done', title: 'Meta batida', icon: 'trophy', rule_hint: 'Concluiu uma meta' },
        { code: 'mission_ace', title: 'Missao cumprida', icon: 'check', rule_hint: 'Missao aprovada' },
        { code: 'family_day', title: 'Dia em familia', icon: 'users', rule_hint: 'Todos registraram no dia' },
        { code: 'setup_complete', title: 'Casa pronta', icon: 'home', rule_hint: 'Onboarding completo' }
    ];

    const DEFAULT_REWARDS = [
        { code: 'frame_streak', kind: 'frame', title: 'Moldura Streak', cost_coins: 40, min_level: 1, payload: '{"css":"frame-streak"}', sort_order: 1 },
        { code: 'frame_blue', kind: 'frame', title: 'Moldura Azul', cost_coins: 60, min_level: 2, payload: '{"css":"frame-blue"}', sort_order: 2 },
        { code: 'title_guardian', kind: 'title', title: 'Guardiao do mes', cost_coins: 80, min_level: 2, payload: '{"label":"Guardiao do mes"}', sort_order: 3 },
        { code: 'title_ant', kind: 'title', title: 'Formiga', cost_coins: 50, min_level: 1, payload: '{"label":"Formiga"}', sort_order: 4 },
        { code: 'title_star', kind: 'title', title: 'Estrela da missao', cost_coins: 70, min_level: 2, payload: '{"label":"Estrela da missao"}', sort_order: 5 },
        { code: 'accent_teal', kind: 'accent', title: 'Destaque teal', cost_coins: 30, min_level: 1, payload: '{"color":"#489e9e"}', sort_order: 6 },
        { code: 'accent_orange', kind: 'accent', title: 'Destaque laranja', cost_coins: 30, min_level: 1, payload: '{"color":"#ffad60"}', sort_order: 7 },
        { code: 'goal_pig', kind: 'goal_skin', title: 'Meta porquinho', cost_coins: 55, min_level: 1, payload: '{"skin":"pig"}', sort_order: 8 },
        { code: 'goal_rocket', kind: 'goal_skin', title: 'Meta foguete', cost_coins: 75, min_level: 3, payload: '{"skin":"rocket"}', sort_order: 9 },
        { code: 'cele_stars', kind: 'celebration', title: 'Celebracao estrelas', cost_coins: 45, min_level: 1, payload: '{"fx":"stars"}', sort_order: 10 },
        { code: 'cele_coins', kind: 'celebration', title: 'Celebracao moedas', cost_coins: 45, min_level: 1, payload: '{"fx":"coins"}', sort_order: 11 },
        { code: 'mascot_hat', kind: 'mascot_acc', title: 'Chapeu do mascote', cost_coins: 0, min_level: 1, unlock_rule: 'challenge', payload: '{"acc":"hat"}', sort_order: 12 },
        { code: 'sticker_split', kind: 'sticker', title: 'Figurinha Split', cost_coins: 25, min_level: 1, payload: '{"sticker":"split"}', sort_order: 13 },
        { code: 'sticker_budget', kind: 'sticker', title: 'Figurinha Orcamento', cost_coins: 25, min_level: 1, payload: '{"sticker":"budget"}', sort_order: 14 },
        { code: 'glasses_sun', kind: 'avatar_acc', title: 'Oculos de sol', cost_coins: 35, min_level: 1, payload: '{"area":"face","acc":"sunglasses"}', sort_order: 15 },
        { code: 'glasses_round', kind: 'avatar_acc', title: 'Oculos redondo dourado', cost_coins: 40, min_level: 1, payload: '{"area":"face","acc":"round"}', sort_order: 16 },
        { code: 'glasses_heart', kind: 'avatar_acc', title: 'Oculos de coracao', cost_coins: 50, min_level: 2, payload: '{"area":"face","acc":"heart"}', sort_order: 17 },
        { code: 'glasses_party', kind: 'avatar_acc', title: 'Oculos estrela festa', cost_coins: 60, min_level: 2, payload: '{"area":"face","acc":"party"}', sort_order: 18 },
        { code: 'glasses_cyber', kind: 'avatar_acc', title: 'Visor cyber', cost_coins: 90, min_level: 3, payload: '{"area":"face","acc":"cyber"}', sort_order: 19 }
    ];

    // -------- Default seeds (categorias iniciais para familias novas) ----------
    const DEFAULT_EXPENSE_CATEGORIES = [
        { name: 'Casa',                 icon: 'home',     color: '#ffad60' },
        { name: 'Compras de mercado',   icon: 'cart',     color: '#78d68c' },
        { name: 'Restaurante',          icon: 'food',     color: '#f08a3a' },
        { name: 'Lazer',                icon: 'gamepad',  color: '#489e9e' },
        { name: 'Transporte',           icon: 'car',      color: '#3d5afe' },
        { name: 'Café',                 icon: 'coffee',   color: '#a855f7' },
        { name: 'Saúde',                icon: 'health',   color: '#ec4899' },
        { name: 'Roupas',               icon: 'shirt',    color: '#c6934b' },
        { name: 'Educação',             icon: 'book',     color: '#85c1ff' },
        { name: 'Pet',                  icon: 'paw',      color: '#ef5350' },
        { name: 'Contas',               icon: 'bolt',     color: '#6c8eef' },
        { name: 'Assinaturas',          icon: 'tv',       color: '#9aa3b5' },
        { name: 'Viagem',               icon: 'plane',    color: '#85c1ff' },
        { name: 'Investimentos',        icon: 'chart',    color: '#78d68c' }
    ];
    const DEFAULT_INCOME_CATEGORIES = [
        { name: 'Salário',         icon: 'wallet',  color: '#3d5afe' },
        { name: 'Presente',        icon: 'gift',    color: '#ec4899' },
        { name: 'Juros',           icon: 'bank',    color: '#78d68c' },
        { name: 'Investimentos',   icon: 'chart',   color: '#78d68c' },
        { name: 'Outros',          icon: 'tag',     color: '#78d68c' }
    ];

    const ASSET_TYPES = {
        piggy:  { label: 'Cofrinho', icon: 'piggy',  color: '#ec4899' },
        stocks: { label: 'Ações',    icon: 'chart',  color: '#3d5afe' },
        funds:  { label: 'Fundos',   icon: 'bank',   color: '#78d68c' },
        crypto: { label: 'Cripto',   icon: 'coin',   color: '#ffad60' },
        other:  { label: 'Outro',    icon: 'wallet', color: '#9aa3b5' }
    };

    /** Ícones preferidos por nome de categoria (sem acento, minúsculo). */
    const CATEGORY_ICON_BY_NAME = {
        casa: 'home', moradia: 'home', aluguel: 'home', condominio: 'home', reforma: 'home',
        mercado: 'cart', compras: 'cart', supermercado: 'cart', 'compras de mercado': 'cart', feira: 'cart',
        restaurante: 'food', comida: 'food', alimentacao: 'food', delivery: 'food', ifood: 'food',
        lanche: 'food', padaria: 'food', marmita: 'food', jantar: 'food', almoco: 'food',
        lazer: 'gamepad', jogos: 'gamepad', entretenimento: 'gamepad', hobby: 'gamepad', cinema: 'film',
        transporte: 'car', uber: 'car', combustivel: 'gas', gasolina: 'gas', estacionamento: 'car',
        onibus: 'bus', metro: 'train', trem: 'train', bicicleta: 'bike', moto: 'bike',
        cafe: 'coffee', cafeteria: 'coffee',
        saude: 'health', farmacia: 'pill', remedio: 'pill', medico: 'health', dentista: 'health', hospital: 'health',
        roupas: 'shirt', vestuario: 'shirt', calcados: 'shoe', sapato: 'shoe', tenis: 'shoe',
        educacao: 'book', escola: 'school', curso: 'school', faculdade: 'school', livro: 'book',
        pet: 'paw', pets: 'paw', animal: 'paw', animais: 'paw', cachorro: 'paw', gato: 'paw',
        veterinario: 'paw', racao: 'paw',
        contas: 'bolt', utilidades: 'bolt', luz: 'bolt', energia: 'bolt', agua: 'water',
        gas: 'fire', iptu: 'receipt', imposto: 'receipt', taxa: 'receipt', boleto: 'receipt',
        assinaturas: 'tv', streaming: 'tv', netflix: 'tv', spotify: 'music', disney: 'tv', youtube: 'tv',
        viagem: 'plane', viagens: 'plane', hotel: 'tent', turismo: 'globe', passagem: 'plane',
        internet: 'wifi', telefone: 'phone', celular: 'phone', chip: 'phone',
        academia: 'gym', esporte: 'gym', fitness: 'gym', yoga: 'gym',
        bebe: 'baby', infantil: 'baby', crianca: 'baby', fralda: 'baby',
        beleza: 'scissors', cabelo: 'scissors', salao: 'brush', manicure: 'brush', cosmetico: 'brush',
        presente: 'gift', presentes: 'gift', aniversario: 'gift', natal: 'gift',
        salario: 'wallet', freelance: 'work', renda: 'wallet', mesada: 'coin', bonus: 'coin',
        juros: 'bank', rendimento: 'bank', investimento: 'chart', investimentos: 'chart', poupanca: 'piggy',
        tecnologia: 'device', eletronico: 'device', computador: 'device', software: 'device',
        lavanderia: 'washer', limpeza: 'washer',
        doacao: 'heart', caridade: 'heart',
        outros: 'tag', diversificados: 'tag', geral: 'tag'
    };

    function normalizeCategoryName(name) {
        return String(name || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function suggestCategoryIcon(name) {
        const n = normalizeCategoryName(name);
        if (!n) return null;
        if (CATEGORY_ICON_BY_NAME[n]) return CATEGORY_ICON_BY_NAME[n];
        const keys = Object.keys(CATEGORY_ICON_BY_NAME).sort((a, b) => b.length - a.length);
        for (const key of keys) {
            if (key.length < 3) continue;
            if (n.includes(key)) return CATEGORY_ICON_BY_NAME[key];
        }
        return null;
    }

    // -------- Estado interno ----------
    let _idb = null;
    let _sql = null;
    let _db = null;
    let _currentFamilyId = null;
    let _currentUserId = null; // usuario logado (filtra dados pessoais no sync)
    // Perfil (adolescente/crianca) cujas contas, lancamentos e transferencias sao os
    // unicos visiveis nas listagens. null = adulto, ve tudo da familia.
    let _viewerMemberId = null;
    const PRIVATE_TABLES = new Set(['personal_budgets', 'personal_budget_items']);
    let _seedDefaults = false; // marcado quando uma familia foi criada local-mente sem dados ainda

    function uid() {
        return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    }
    function nowMs() { return Date.now(); }

    async function init() {
        [_idb, _sql] = await Promise.all([openIDB(), loadSqlJs()]);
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
    /** true se ja existe banco local salvo para a familia (ou seja, ja sincronizou neste aparelho). */
    async function hasFamilyDb(id) {
        const s = idbTx(_idb, STORE_DBS, 'readonly');
        const n = await new Promise((res, rej) => { const r = s.count(id); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
        return n > 0;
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
        const openedAt = nowMs();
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
        _currentFamilyId = serverId; // backfills (fid) precisam da familia ja definida
        ensureSchemaColumns();
        ensurePostIndexes();
        backfillMemberKinds();
        const bankBackfilled = backfillBankAccounts();
        const iconsBackfilled = backfillCategoryIcons();
        const transferTxBackfilled = backfillTransferTransactions();
        const investCatsBackfilled = backfillInvestimentosCategories();
        await setCurrentFamilyId(serverId);
        await upsertFamily({ id: serverId, name: (opts && opts.name) || 'Familia', role: opts && opts.role });
        // Banco novo neste aparelho: tudo o que existe vira do pull, so precisa subir o que for criado daqui em diante.
        if (_seedDefaults) await setLastPushedAt(serverId, openedAt - PUSH_OVERLAP_MS);
        if (bankBackfilled || iconsBackfilled || transferTxBackfilled || investCatsBackfilled) await persist();
        return { seedDefaults: _seedDefaults };
    }

    /** Adiciona colunas novas em tabelas antigas (SQLite nao altera via CREATE IF NOT EXISTS). */
    function ensureSchemaColumns() {
        if (!_db) return;
        for (const [table, cols] of Object.entries(EXTRA_COLUMNS)) {
            const existing = rows(`PRAGMA table_info(${table})`).map(c => c.name);
            for (const [col, typ] of cols) {
                if (!existing.includes(col)) {
                    run(`ALTER TABLE ${table} ADD COLUMN ${col} ${typ}`);
                }
            }
        }
    }

    /** Membros ja existentes sem kind viram adulto (backfill local). */
    function backfillMemberKinds() {
        if (!_db) return;
        const cols = rows(`PRAGMA table_info(members)`).map(c => c.name);
        if (!cols.includes('kind')) return;
        run(`UPDATE members SET kind = 'adult' WHERE kind IS NULL OR TRIM(kind) = ''`);
        if (cols.includes('login_enabled')) {
            run(`UPDATE members SET login_enabled = 1 WHERE login_enabled IS NULL`);
        }
    }

    /**
     * Aplica ícones mais descritivos em categorias existentes (ex.: Pet → paw).
     * Roda uma vez por família (meta category_icons_v2).
     */
    function backfillCategoryIcons() {
        if (!_db) return false;
        const tables = rows(`SELECT name FROM sqlite_master WHERE type='table' AND name='categories'`);
        if (!tables.length) return false;
        const done = one(`SELECT value FROM meta WHERE key=?`, ['category_icons_v2']);
        if (done && String(done.value) === '1') return false;

        const cats = rows(`SELECT id, name, icon FROM categories WHERE deleted_at IS NULL`);
        let changed = false;
        const ts = nowMs();
        for (const c of cats) {
            const suggested = suggestCategoryIcon(c.name);
            if (!suggested || c.icon === suggested) continue;
            const n = normalizeCategoryName(c.name);
            // Atualiza genéricos ou categorias de pet (sempre patinha)
            const generic = !c.icon || c.icon === 'help' || c.icon === 'tag' || c.icon === 'more';
            const forcePet = /\bpet\b|pets|animal|animais|cachorro|gato/.test(n);
            if (!generic && !forcePet) continue;
            run(`UPDATE categories SET icon=?, updated_at=? WHERE id=?`, [suggested, ts, c.id]);
            changed = true;
        }
        run(
            `INSERT INTO meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value`,
            ['category_icons_v2', '1']
        );
        return changed;
    }

    /** Indices que usam colunas adicionadas via ALTER — so depois do ensureSchemaColumns. */
    function ensurePostIndexes() {
        if (!_db) return;
        run(`CREATE INDEX IF NOT EXISTS idx_tx_card ON transactions(credit_card_id)`);
        run(`CREATE INDEX IF NOT EXISTS idx_tx_inst_grp ON transactions(installment_group_id)`);
        run(`CREATE INDEX IF NOT EXISTS idx_tx_account ON transactions(account_id)`);
        run(`CREATE INDEX IF NOT EXISTS idx_tx_transfer ON transactions(transfer_id)`);
        run(`CREATE INDEX IF NOT EXISTS idx_tr_from_account ON transfers(from_account_id)`);
        run(`CREATE INDEX IF NOT EXISTS idx_tr_to_account ON transfers(to_account_id)`);
        run(`CREATE INDEX IF NOT EXISTS idx_bank_acc_updated ON bank_accounts(updated_at)`);
        run(`CREATE INDEX IF NOT EXISTS idx_bank_acc_member ON bank_accounts(member_id)`);
    }

    /**
     * Contas bancarias: para cada membro sem conta, cria uma padrao e
     * vincula transacoes/transferencias antigas (sem account_id).
     */
    function backfillBankAccounts() {
        if (!_db) return false;
        const tables = rows(`SELECT name FROM sqlite_master WHERE type='table' AND name='bank_accounts'`);
        if (!tables.length) return false;
        const txCols = rows(`PRAGMA table_info(transactions)`).map(c => c.name);
        const trCols = rows(`PRAGMA table_info(transfers)`).map(c => c.name);
        if (!txCols.includes('account_id')) return false;

        let changed = false;
        const members = rows(`SELECT * FROM members WHERE deleted_at IS NULL`);
        const ts = nowMs();
        const defaultByMember = {};
        for (const m of members) {
            let acc = one(
                `SELECT * FROM bank_accounts WHERE deleted_at IS NULL AND member_id=? ORDER BY created_at ASC LIMIT 1`,
                [m.id]
            );
            if (!acc) {
                const id = uid();
                run(
                    `INSERT INTO bank_accounts(id,family_id,member_id,name,icon,color,created_at,updated_at)
                     VALUES (?,?,?,?,?,?,?,?)`,
                    [id, m.family_id, m.id, 'Conta corrente', 'bank', m.color || '#78d68c', ts, ts]
                );
                acc = one(`SELECT * FROM bank_accounts WHERE id=?`, [id]);
                changed = true;
            }
            defaultByMember[m.id] = acc.id;
        }

        for (const [memberId, accountId] of Object.entries(defaultByMember)) {
            const pending = one(
                `SELECT 1 AS x FROM transactions
                  WHERE deleted_at IS NULL AND payer_id=? AND (account_id IS NULL OR account_id='') LIMIT 1`,
                [memberId]
            );
            if (!pending) continue;
            run(
                `UPDATE transactions SET account_id=?, updated_at=?
                  WHERE deleted_at IS NULL AND payer_id=? AND (account_id IS NULL OR account_id='')`,
                [accountId, ts, memberId]
            );
            changed = true;
        }

        if (trCols.includes('from_account_id') && trCols.includes('to_account_id')) {
            const transfers = rows(
                `SELECT id, from_member_id, to_member_id FROM transfers
                  WHERE deleted_at IS NULL
                    AND (from_account_id IS NULL OR from_account_id='' OR to_account_id IS NULL OR to_account_id='')`
            );
            for (const tr of transfers) {
                const fromAcc = defaultByMember[tr.from_member_id] || null;
                const toAcc = defaultByMember[tr.to_member_id] || null;
                if (!fromAcc || !toAcc) continue;
                run(
                    `UPDATE transfers SET from_account_id=?, to_account_id=?, updated_at=? WHERE id=?`,
                    [fromAcc, toAcc, ts, tr.id]
                );
                changed = true;
            }
        }
        return changed;
    }

    /** Garante Investimentos em familias que ja tinham categorias. */
    function backfillInvestimentosCategories() {
        if (!_db) return false;
        const r = one(`SELECT COUNT(1) AS c FROM categories WHERE deleted_at IS NULL`);
        if (!r || !r.c) return false;
        const before = one(
            `SELECT COUNT(1) AS c FROM categories
              WHERE deleted_at IS NULL AND lower(name)=lower('Investimentos')`
        );
        ensureInvestimentosCategories();
        const after = one(
            `SELECT COUNT(1) AS c FROM categories
              WHERE deleted_at IS NULL AND lower(name)=lower('Investimentos')`
        );
        return ((after && after.c) || 0) > ((before && before.c) || 0);
    }

    /** Aplica categorias padrao se a familia for nova e o pull nao trouxe nada. */
    async function seedDefaultsIfEmpty() {
        if (!_db || !_currentFamilyId) return;
        await seedGamificationIfEmpty();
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
    async function memberCreate({ name, icon, color, avatar, kind, loginEnabled, allowanceAmount, allowanceDay, defaultSplitPercent }) {
        const id = uid(); const ts = nowMs();
        const k = normalizeMemberKind(kind);
        const memberColor = color || '#78d68c';
        const av = normalizeAvatar(avatar);
        const splitPct = defaultSplitPercent != null && defaultSplitPercent !== '' ? Number(defaultSplitPercent) : null;
        run(
            `INSERT INTO members(id,family_id,name,icon,color,avatar,kind,login_enabled,allowance_amount,allowance_day,default_split_percent,created_at,updated_at)
             VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
            [
                id, fid(), name, icon || 'user', memberColor, av, k,
                loginEnabled === 0 || loginEnabled === false ? 0 : 1,
                allowanceAmount != null && allowanceAmount !== '' ? Number(allowanceAmount) : null,
                allowanceDay != null && allowanceDay !== '' ? Number(allowanceDay) : null,
                splitPct,
                ts, ts
            ]
        );
        // Conta bancaria padrao do titular (pode renomear depois em Contas)
        run(
            `INSERT INTO bank_accounts(id,family_id,member_id,name,icon,color,created_at,updated_at)
             VALUES (?,?,?,?,?,?,?,?)`,
            [uid(), fid(), id, 'Conta corrente', 'bank', memberColor, ts, ts]
        );
        await ensureMemberStats(id);
        await persist();
        return one(`SELECT * FROM members WHERE id=?`, [id]);
    }
    async function memberUpdate(id, { name, icon, color, avatar, kind, loginEnabled, allowanceAmount, allowanceDay, defaultSplitPercent }) {
        const cur = one(`SELECT * FROM members WHERE id=?`, [id]);
        const k = kind != null ? normalizeMemberKind(kind) : (cur && cur.kind) || 'adult';
        const login = loginEnabled === undefined
            ? (cur && cur.login_enabled != null ? cur.login_enabled : 1)
            : (loginEnabled === 0 || loginEnabled === false ? 0 : 1);
        const allowAmt = allowanceAmount === undefined
            ? (cur && cur.allowance_amount)
            : (allowanceAmount != null && allowanceAmount !== '' ? Number(allowanceAmount) : null);
        const allowDay = allowanceDay === undefined
            ? (cur && cur.allowance_day)
            : (allowanceDay != null && allowanceDay !== '' ? Number(allowanceDay) : null);
        const splitPct = defaultSplitPercent === undefined
            ? (cur && cur.default_split_percent)
            : (defaultSplitPercent != null && defaultSplitPercent !== '' ? Number(defaultSplitPercent) : null);
        const av = avatar === undefined ? (cur && cur.avatar) : normalizeAvatar(avatar);
        run(
            `UPDATE members SET name=?, icon=?, color=?, avatar=?, kind=?, login_enabled=?, allowance_amount=?, allowance_day=?, default_split_percent=?, updated_at=? WHERE id=?`,
            [name, icon || 'user', color || '#78d68c', av, k, login, allowAmt, allowDay, splitPct, nowMs(), id]
        );
        await persist();
    }
    /** Atualiza so os percentuais padrao de divisao (um persist). items: [{id, percent}] */
    async function membersUpdateDefaultSplits(items) {
        const ts = nowMs();
        for (const it of (items || [])) {
            if (!it || !it.id) continue;
            const pct = it.percent != null && it.percent !== '' ? Number(it.percent) : null;
            run(
                `UPDATE members SET default_split_percent=?, updated_at=? WHERE id=? AND deleted_at IS NULL`,
                [pct, ts, it.id]
            );
        }
        await persist();
    }
    function normalizeMemberKind(kind) {
        const k = String(kind || 'adult').toLowerCase();
        return (k === 'teen' || k === 'child' || k === 'adult') ? k : 'adult';
    }
    function normalizeAvatar(avatar) {
        if (avatar == null || avatar === '') return null;
        const s = String(avatar);
        if (!s.startsWith('data:image/')) return null;
        // Evita payloads enormes no sync (~120KB de data URL)
        if (s.length > 160000) return null;
        return s;
    }
    async function memberDelete(id) {
        const has = one(`SELECT 1 AS x FROM transactions   WHERE deleted_at IS NULL AND payer_id=? LIMIT 1`, [id])
                 || one(`SELECT 1 AS x FROM transaction_splits WHERE deleted_at IS NULL AND member_id=? LIMIT 1`, [id])
                 || one(`SELECT 1 AS x FROM transfers      WHERE deleted_at IS NULL AND (from_member_id=? OR to_member_id=?) LIMIT 1`, [id, id])
                 || one(`SELECT 1 AS x FROM bank_accounts  WHERE deleted_at IS NULL AND member_id=? LIMIT 1`, [id]);
        if (has) throw new Error('Existem contas ou transacoes vinculadas a este membro. Apague-as antes.');
        const sole = one(
            `SELECT ccm.credit_card_id AS id
               FROM credit_card_members ccm
              WHERE ccm.deleted_at IS NULL AND ccm.member_id=?
                AND NOT EXISTS (
                    SELECT 1 FROM credit_card_members o
                     WHERE o.deleted_at IS NULL
                       AND o.credit_card_id = ccm.credit_card_id
                       AND o.member_id != ?
                )
              LIMIT 1`,
            [id, id]
        );
        if (sole) throw new Error('Este membro e o unico vinculado a um cartao. Vincule outro membro ao cartao antes.');
        const ts = nowMs();
        run(`UPDATE credit_card_members SET deleted_at=?, updated_at=? WHERE member_id=? AND deleted_at IS NULL`, [ts, ts, id]);
        run(`UPDATE members SET deleted_at=?, updated_at=? WHERE id=?`, [ts, ts, id]);
        await persist();
    }

    // ---- Bank accounts (contas bancarias + ativos vinculados) ----
    function isAssetAccount(acc) {
        return !!(acc && String(acc.kind || 'bank') === 'asset');
    }
    function normalizeAccountKind(kind) {
        return String(kind || 'bank') === 'asset' ? 'asset' : 'bank';
    }
    function normalizeAssetType(assetType) {
        const k = String(assetType || 'other');
        return ASSET_TYPES[k] ? k : 'other';
    }
    function accountsList(filters) {
        const f = filters || {};
        const where = ['a.deleted_at IS NULL'];
        const params = [];
        if (_viewerMemberId) { where.push('a.member_id = ?'); params.push(_viewerMemberId); }
        if (f.kind === 'bank' || f.kind === 'asset') {
            where.push(`COALESCE(a.kind, 'bank') = ?`);
            params.push(f.kind);
        }
        if (f.parentAccountId) {
            where.push('a.parent_account_id = ?');
            params.push(f.parentAccountId);
        }
        if (f.banksOnly) {
            where.push(`COALESCE(a.kind, 'bank') = 'bank'`);
        }
        return rows(
            `SELECT a.*, m.name AS member_name, m.color AS member_color, m.icon AS member_icon,
                    p.name AS parent_name
               FROM bank_accounts a
          LEFT JOIN members m ON m.id = a.member_id AND m.deleted_at IS NULL
          LEFT JOIN bank_accounts p ON p.id = a.parent_account_id AND p.deleted_at IS NULL
              WHERE ${where.join(' AND ')}
           ORDER BY m.name ASC,
                    CASE WHEN COALESCE(a.kind, 'bank') = 'asset' THEN 1 ELSE 0 END ASC,
                    COALESCE(a.parent_account_id, a.id) ASC,
                    a.created_at ASC`,
            params
        );
    }
    function accountGet(id) {
        return one(
            `SELECT a.*, m.name AS member_name, p.name AS parent_name
               FROM bank_accounts a
          LEFT JOIN members m ON m.id = a.member_id AND m.deleted_at IS NULL
          LEFT JOIN bank_accounts p ON p.id = a.parent_account_id AND p.deleted_at IS NULL
              WHERE a.id=?`,
            [id]
        );
    }
    function accountsForMember(memberId) {
        return rows(
            `SELECT * FROM bank_accounts WHERE deleted_at IS NULL AND member_id=?
              ORDER BY CASE WHEN COALESCE(kind, 'bank') = 'asset' THEN 1 ELSE 0 END ASC, created_at ASC`,
            [memberId]
        );
    }
    function assetsForAccount(parentAccountId) {
        return rows(
            `SELECT a.*, m.name AS member_name
               FROM bank_accounts a
          LEFT JOIN members m ON m.id = a.member_id AND m.deleted_at IS NULL
              WHERE a.deleted_at IS NULL
                AND COALESCE(a.kind, 'bank') = 'asset'
                AND a.parent_account_id = ?
           ORDER BY a.created_at ASC`,
            [parentAccountId]
        );
    }
    function normalizeInitialBalance(amount, date) {
        const hasAmount = amount != null && amount !== '';
        const hasDate = !!(date && String(date).trim());
        if (!hasAmount && !hasDate) return { amount: null, date: null };
        if (hasAmount && !hasDate) throw new Error('Informe a data do saldo inicial.');
        if (!hasAmount && hasDate) throw new Error('Informe o valor do saldo inicial.');
        const n = Number(amount);
        if (!Number.isFinite(n)) throw new Error('Saldo inicial invalido.');
        const d = String(date).trim();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) throw new Error('Data do saldo inicial invalida.');
        return { amount: n, date: d };
    }

    async function accountCreate({ name, memberId, icon, color, initialBalance, initialBalanceDate,
                                   kind, parentAccountId, assetType }) {
        const accKind = normalizeAccountKind(kind);
        let mid = memberId || null;
        let parentId = null;
        let aType = null;
        if (accKind === 'asset') {
            if (!parentAccountId) throw new Error('Selecione a conta bancaria do ativo.');
            const parent = one(
                `SELECT id, member_id, kind FROM bank_accounts WHERE id=? AND deleted_at IS NULL`,
                [parentAccountId]
            );
            if (!parent) throw new Error('Conta bancaria nao encontrada.');
            if (normalizeAccountKind(parent.kind) === 'asset') {
                throw new Error('Ativo deve ficar dentro de uma conta bancaria.');
            }
            parentId = parent.id;
            mid = parent.member_id;
            aType = normalizeAssetType(assetType);
        } else if (!mid) {
            throw new Error('Selecione o titular (membro da familia).');
        }
        const mem = one(`SELECT id FROM members WHERE id=? AND deleted_at IS NULL`, [mid]);
        if (!mem) throw new Error('Membro nao encontrado.');
        const n = (name || '').trim();
        if (!n) throw new Error(accKind === 'asset' ? 'Informe o nome do ativo.' : 'Informe o nome da conta.');
        const opening = normalizeInitialBalance(initialBalance, initialBalanceDate);
        const defaults = aType && ASSET_TYPES[aType] ? ASSET_TYPES[aType] : null;
        const id = uid(); const ts = nowMs();
        run(
            `INSERT INTO bank_accounts(
                id,family_id,member_id,name,icon,color,kind,parent_account_id,asset_type,
                initial_balance,initial_balance_date,created_at,updated_at
             ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
            [
                id, fid(), mid, n,
                icon || (defaults && defaults.icon) || (accKind === 'asset' ? 'piggy' : 'bank'),
                color || (defaults && defaults.color) || '#78d68c',
                accKind, parentId, aType,
                opening.amount, opening.date, ts, ts
            ]
        );
        await persist();
        return accountGet(id);
    }
    async function accountUpdate(id, { name, memberId, icon, color, initialBalance, initialBalanceDate,
                                       parentAccountId, assetType }) {
        const cur = accountGet(id);
        if (!cur || cur.deleted_at) throw new Error('Conta nao encontrada.');
        const accKind = normalizeAccountKind(cur.kind);
        let mid = memberId || cur.member_id;
        let parentId = cur.parent_account_id || null;
        let aType = cur.asset_type || null;
        if (accKind === 'asset') {
            const nextParent = parentAccountId !== undefined ? parentAccountId : cur.parent_account_id;
            if (!nextParent) throw new Error('Selecione a conta bancaria do ativo.');
            const parent = one(
                `SELECT id, member_id, kind FROM bank_accounts WHERE id=? AND deleted_at IS NULL`,
                [nextParent]
            );
            if (!parent) throw new Error('Conta bancaria nao encontrada.');
            if (normalizeAccountKind(parent.kind) === 'asset') {
                throw new Error('Ativo deve ficar dentro de uma conta bancaria.');
            }
            if (parent.id === id) throw new Error('Ativo invalido.');
            parentId = parent.id;
            mid = parent.member_id;
            if (assetType !== undefined) aType = normalizeAssetType(assetType);
            else aType = normalizeAssetType(cur.asset_type);
        } else {
            parentId = null;
            aType = null;
        }
        const mem = one(`SELECT id FROM members WHERE id=? AND deleted_at IS NULL`, [mid]);
        if (!mem) throw new Error('Membro nao encontrado.');
        const n = (name != null ? name : cur.name || '').trim();
        if (!n) throw new Error(accKind === 'asset' ? 'Informe o nome do ativo.' : 'Informe o nome da conta.');
        const opening = (initialBalance !== undefined || initialBalanceDate !== undefined)
            ? normalizeInitialBalance(
                initialBalance !== undefined ? initialBalance : cur.initial_balance,
                initialBalanceDate !== undefined ? initialBalanceDate : cur.initial_balance_date
            )
            : { amount: cur.initial_balance, date: cur.initial_balance_date };
        const defaults = aType && ASSET_TYPES[aType] ? ASSET_TYPES[aType] : null;
        run(
            `UPDATE bank_accounts
                SET name=?, member_id=?, icon=?, color=?, kind=?, parent_account_id=?, asset_type=?,
                    initial_balance=?, initial_balance_date=?, updated_at=?
              WHERE id=?`,
            [
                n, mid,
                icon || cur.icon || (defaults && defaults.icon) || (accKind === 'asset' ? 'piggy' : 'bank'),
                color || cur.color || (defaults && defaults.color) || '#78d68c',
                accKind, parentId, aType,
                opening.amount, opening.date, nowMs(), id
            ]
        );
        await persist();
        return accountGet(id);
    }
    async function accountDelete(id) {
        const cur = accountGet(id);
        if (!cur || cur.deleted_at) throw new Error('Conta nao encontrada.');
        const hasChildren = one(
            `SELECT 1 AS x FROM bank_accounts
              WHERE deleted_at IS NULL AND parent_account_id=? LIMIT 1`,
            [id]
        );
        if (hasChildren) throw new Error('Apague os ativos desta conta antes.');
        const hasTx = one(
            `SELECT 1 AS x FROM transactions WHERE deleted_at IS NULL AND account_id=? LIMIT 1`,
            [id]
        );
        const hasTr = one(
            `SELECT 1 AS x FROM transfers
              WHERE deleted_at IS NULL AND (from_account_id=? OR to_account_id=?) LIMIT 1`,
            [id, id]
        );
        if (hasTx || hasTr) throw new Error('Existem lancamentos vinculados a esta conta. Apague-os antes.');
        const ts = nowMs();
        run(`UPDATE bank_accounts SET deleted_at=?, updated_at=? WHERE id=?`, [ts, ts, id]);
        await persist();
    }
    /**
     * Saldo = saldo inicial (na data de abertura) + receitas - despesas +/- transferencias
     * com date >= data do saldo inicial (e dentro de filters.from/to, se houver).
     */
    function accountBalance(accountId, filters) {
        const f = filters || {};
        const acc = one(
            `SELECT initial_balance, initial_balance_date FROM bank_accounts WHERE id=? AND deleted_at IS NULL`,
            [accountId]
        );
        if (!acc) return 0;
        const openDate = acc.initial_balance_date || null;
        const openBal = Number(acc.initial_balance) || 0;

        let from = f.from || null;
        if (openDate) {
            if (!from || from < openDate) from = openDate;
        }
        const to = f.to || null;

        // Lancamentos gerados por transferencia nao entram aqui: o efeito no saldo
        // ja vem da tabela transfers (evita contagem em dobro).
        const txWhere = ['t.deleted_at IS NULL', 't.account_id=?', '(t.transfer_id IS NULL OR t.transfer_id = \'\')'];
        const trWhere = ['deleted_at IS NULL'];
        const params = [accountId];
        if (from) { txWhere.push('t.date >= ?'); trWhere.push('date >= ?'); params.push(from); }
        if (to)   { txWhere.push('t.date <= ?'); trWhere.push('date <= ?'); params.push(to); }

        const income = one(
            `SELECT COALESCE(SUM(t.amount),0) AS v FROM transactions t WHERE t.type='income' AND ${txWhere.join(' AND ')}`,
            params
        );
        const expense = one(
            `SELECT COALESCE(SUM(t.amount),0) AS v FROM transactions t WHERE t.type='expense' AND ${txWhere.join(' AND ')}`,
            params
        );
        const trParams = [accountId, ...params.slice(1)];
        const tOut = one(
            `SELECT COALESCE(SUM(amount),0) AS v FROM transfers WHERE from_account_id=? AND ${trWhere.join(' AND ')}`,
            trParams
        );
        const tIn = one(
            `SELECT COALESCE(SUM(amount),0) AS v FROM transfers WHERE to_account_id=? AND ${trWhere.join(' AND ')}`,
            trParams
        );

        let includeOpen = openDate != null && acc.initial_balance != null;
        if (includeOpen) {
            if (f.from && f.from > openDate) includeOpen = false;
            if (to && to < openDate) includeOpen = false;
        }

        return (includeOpen ? openBal : 0)
            + ((income && income.v) || 0)
            - ((expense && expense.v) || 0)
            + ((tIn && tIn.v) || 0)
            - ((tOut && tOut.v) || 0);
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
            [id, fid(), name, type, icon || 'help', color || '#78d68c', budget == null ? null : Number(budget), ts, ts]
        );
        await persist();
        return one(`SELECT * FROM categories WHERE id=?`, [id]);
    }
    async function categoryUpdate(id, { name, type, icon, color, budget }) {
        run(
            `UPDATE categories SET name=?, type=?, icon=?, color=?, budget=?, updated_at=? WHERE id=?`,
            [name, type, icon || 'help', color || '#78d68c', budget == null ? null : Number(budget), nowMs(), id]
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
    /** Filtro por dono: titular da conta bancaria OU membro vinculado ao cartao. */
    function memberOwnershipSQL(alias) {
        const t = alias || 't';
        return `(
            EXISTS (
                SELECT 1 FROM bank_accounts a
                 WHERE a.deleted_at IS NULL AND a.id = ${t}.account_id AND a.member_id = ?
            )
            OR EXISTS (
                SELECT 1 FROM credit_card_members ccm
                 WHERE ccm.deleted_at IS NULL
                   AND ccm.credit_card_id = ${t}.credit_card_id
                   AND ccm.member_id = ?
            )
            OR (
                ${t}.account_id IS NULL AND ${t}.credit_card_id IS NULL
                AND (
                    ${t}.payer_id = ?
                    OR EXISTS (
                        SELECT 1 FROM transaction_splits s
                         WHERE s.deleted_at IS NULL AND s.transaction_id = ${t}.id AND s.member_id = ?
                    )
                )
            )
        )`;
    }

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
    function scopedFilters(filters) {
        const f = filters || {};
        return _viewerMemberId && !f.unscoped ? { ...f, memberId: _viewerMemberId } : f;
    }

    function txList(filters) {
        const f = scopedFilters(filters);
        const where = ['t.deleted_at IS NULL'];
        const params = [];
        if (f.type)        { where.push('t.type = ?');        params.push(f.type); }
        if (f.from)        { where.push('t.date >= ?');       params.push(f.from); }
        if (f.to)          { where.push('t.date <= ?');       params.push(f.to); }
        if (f.categoryId)  { where.push('t.category_id = ?'); params.push(f.categoryId); }
        if (f.memberId) {
            where.push(memberOwnershipSQL('t'));
            params.push(f.memberId, f.memberId, f.memberId, f.memberId);
        }
        return rows(
            `SELECT t.* FROM transactions t WHERE ${where.join(' AND ')} ORDER BY t.date DESC, t.created_at DESC`,
            params
        );
    }

    function txAggregateByCategory(filters) {
        const f = scopedFilters(filters);
        // Transferencias conta↔conta sem categoria ficam fora do grafico;
        // transferencias com ativo (categoria Investimentos) entram no total.
        const where = [
            't.deleted_at IS NULL',
            't.category_id IS NOT NULL',
            '(t.transfer_id IS NULL OR t.transfer_id = \'\' OR t.category_id IS NOT NULL)'
        ];
        const params = [];
        if (f.type)        { where.push('t.type = ?');        params.push(f.type); }
        if (f.from)        { where.push('t.date >= ?');       params.push(f.from); }
        if (f.to)          { where.push('t.date <= ?');       params.push(f.to); }
        if (f.memberId) {
            where.push(memberOwnershipSQL('t'));
            params.push(f.memberId, f.memberId, f.memberId, f.memberId);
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
        const f = scopedFilters(filters);
        // Inclui lancamentos de transferencia apenas quando tem categoria (ex.: Investimentos).
        const where = [
            't.deleted_at IS NULL',
            '(t.transfer_id IS NULL OR t.transfer_id = \'\' OR t.category_id IS NOT NULL)'
        ];
        const params = [];
        if (f.type)        { where.push('t.type = ?');        params.push(f.type); }
        if (f.from)        { where.push('t.date >= ?');       params.push(f.from); }
        if (f.to)          { where.push('t.date <= ?');       params.push(f.to); }
        if (f.memberId) {
            where.push(memberOwnershipSQL('t'));
            params.push(f.memberId, f.memberId, f.memberId, f.memberId);
        }
        const r = one(`SELECT SUM(t.amount) AS total FROM transactions t WHERE ${where.join(' AND ')}`, params);
        return Number(r && r.total) || 0;
    }

    /** Saldo do membro = soma das contas bancarias dele (+ transferencias entre contas). */
    function memberBalance(memberId, filters) {
        const accounts = accountsForMember(memberId);
        return accounts.reduce((s, a) => s + accountBalance(a.id, filters), 0);
    }

    /**
     * Acertos entre membros: quem deve transferir quanto para quem.
     *
     * Regras:
     * - Despesa dividida: cada participante (≠ pagador) deve `share` ao pagador.
     * - Transferencia entre membros distintos abate a divida (from → to reduz o que from deve a to).
     * - Dividas cruzadas (A deve a B e B deve a A) sao liquidadas no par.
     * - Transferencia conta↔conta do MESMO membro nao entra (so move caixa interno).
     */
    function settlementsList() {
        const members = membersList();
        if (members.length < 2) return [];

        const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
        // net[debtor][creditor] = quanto debtor deve a creditor
        const net = Object.create(null);
        const addDebt = (debtor, creditor, amount) => {
            if (!debtor || !creditor || debtor === creditor) return;
            const amt = Number(amount);
            if (!Number.isFinite(amt) || amt === 0) return;
            if (!net[debtor]) net[debtor] = Object.create(null);
            net[debtor][creditor] = (net[debtor][creditor] || 0) + amt;
        };

        const splitRows = rows(
            `SELECT s.member_id AS member_id, s.share AS share, t.payer_id AS payer_id
               FROM transaction_splits s
               JOIN transactions t ON t.id = s.transaction_id AND t.deleted_at IS NULL
              WHERE s.deleted_at IS NULL
                AND t.type = 'expense'
                AND (t.transfer_id IS NULL OR t.transfer_id = '')`
        );
        for (const r of splitRows) {
            addDebt(r.member_id, r.payer_id, r.share);
        }

        const trRows = rows(
            `SELECT from_member_id, to_member_id, amount
               FROM transfers
              WHERE deleted_at IS NULL
                AND from_member_id IS NOT NULL
                AND to_member_id IS NOT NULL
                AND from_member_id != to_member_id`
        );
        for (const t of trRows) {
            // from pagou to → reduz o que from deve a to
            addDebt(t.from_member_id, t.to_member_id, -Number(t.amount));
        }

        const byId = Object.create(null);
        for (const m of members) byId[m.id] = m;
        const ids = members.map(m => m.id);
        const out = [];
        for (let i = 0; i < ids.length; i++) {
            for (let j = i + 1; j < ids.length; j++) {
                const a = ids[i];
                const b = ids[j];
                const aOwesB = (net[a] && net[a][b]) || 0;
                const bOwesA = (net[b] && net[b][a]) || 0;
                const diff = round2(aOwesB - bOwesA);
                if (Math.abs(diff) < 0.005) continue;
                if (diff > 0) {
                    out.push({
                        fromMemberId: a,
                        toMemberId: b,
                        amount: diff,
                        fromName: byId[a].name,
                        toName: byId[b].name
                    });
                } else {
                    out.push({
                        fromMemberId: b,
                        toMemberId: a,
                        amount: round2(-diff),
                        fromName: byId[b].name,
                        toName: byId[a].name
                    });
                }
            }
        }
        out.sort((x, y) => y.amount - x.amount);
        if (_viewerMemberId) {
            return out.filter(s => s.fromMemberId === _viewerMemberId || s.toMemberId === _viewerMemberId);
        }
        return out;
    }

    /**
     * Resolve fonte do lancamento: conta bancaria XOR cartao de credito.
     * Retorna { accountId, creditCardId, payerId }.
     */
    function resolveTxSource({ accountId, creditCardId, payerId, type }) {
        const hasCard = !!creditCardId;
        const hasAccount = !!accountId;
        if (hasCard && hasAccount) {
            // Cartao prevalece: despesa no cartao nao debita conta bancaria agora
            // (a fatura e outro fluxo). Mantem so o cartao.
        }
        if (hasCard) {
            if (type === 'income') throw new Error('Receita deve ir para uma conta bancaria.');
            const card = one(`SELECT id FROM credit_cards WHERE id=? AND deleted_at IS NULL`, [creditCardId]);
            if (!card) throw new Error('Cartao nao encontrado.');
            const linked = rows(
                `SELECT member_id FROM credit_card_members
                  WHERE deleted_at IS NULL AND credit_card_id=?`,
                [creditCardId]
            ).map(r => r.member_id);
            if (!linked.length) throw new Error('Cartao sem membros vinculados.');
            let resolvedPayer = payerId;
            if (!resolvedPayer || !linked.includes(resolvedPayer)) {
                resolvedPayer = linked.length === 1 ? linked[0] : linked[0];
            }
            return { accountId: null, creditCardId, payerId: resolvedPayer };
        }
        if (hasAccount) {
            const acc = one(`SELECT id, member_id FROM bank_accounts WHERE id=? AND deleted_at IS NULL`, [accountId]);
            if (!acc) throw new Error('Conta bancaria nao encontrada.');
            return { accountId: acc.id, creditCardId: null, payerId: payerId || acc.member_id };
        }
        throw new Error('Selecione uma conta bancaria ou um cartao de credito.');
    }

    async function txCreate({ type, amount, payerId, accountId, categoryId, date, comment, splits, tags,
                              creditCardId, installmentGroupId, installmentNumber, installmentCount, purchaseDate,
                              createdByUserId, skipGamification }) {
        const src = resolveTxSource({ accountId, creditCardId, payerId, type });
        const id = uid(); const ts = nowMs();
        run(
            `INSERT INTO transactions(
                id,family_id,type,amount,payer_id,account_id,category_id,date,comment,
                credit_card_id,installment_group_id,installment_number,installment_count,purchase_date,
                created_by_user_id, created_at,updated_at
             ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
            [
                id, fid(), type, Number(amount), src.payerId, src.accountId, categoryId || null, date, comment || null,
                src.creditCardId, installmentGroupId || null,
                installmentNumber != null ? Number(installmentNumber) : null,
                installmentCount != null ? Number(installmentCount) : null,
                purchaseDate || null,
                createdByUserId || null,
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
        let game = null;
        if (!skipGamification) {
            game = await onTransactionCreated({
                txId: id, comment, createdByUserId
            });
        }
        await persist();
        const out = txGet(id);
        if (out) out._game = game;
        return out;
    }

    /**
     * Importacao em lote (ex.: planilha Excel). So ADICIONA lancamentos: nunca altera
     * nem apaga os existentes. Faz uma unica persistencia no final e nao gera XP.
     * items: [{ type, amount, accountId, creditCardId, categoryId, date, comment, tags }]
     * Retorna { added, failed: [{ index, error }] }.
     */
    async function txBulkImport(items) {
        const list = Array.isArray(items) ? items : [];
        const failed = [];
        let added = 0;
        run('BEGIN');
        try {
            list.forEach((it, index) => {
                try {
                    const src = resolveTxSource({
                        accountId: it.accountId, creditCardId: it.creditCardId, payerId: it.payerId, type: it.type
                    });
                    const id = uid(); const ts = nowMs();
                    run(
                        `INSERT INTO transactions(
                            id,family_id,type,amount,payer_id,account_id,category_id,date,comment,
                            credit_card_id,created_at,updated_at
                         ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
                        [id, fid(), it.type, Number(it.amount), src.payerId, src.accountId,
                         it.categoryId || null, it.date, it.comment || null, src.creditCardId, ts, ts]
                    );
                    if (Array.isArray(it.tags) && it.tags.length) {
                        // _setTags e async, mas so usa run/one (sincronos): nao ha await real.
                        _setTags(id, it.tags);
                    }
                    added++;
                } catch (e) {
                    failed.push({ index, error: (e && e.message) || String(e) });
                }
            });
            run('COMMIT');
        } catch (e) {
            try { run('ROLLBACK'); } catch (_) {}
            throw e;
        }
        if (added) await persist();
        return { added, failed };
    }

    async function txUpdate(id, { type, amount, payerId, accountId, categoryId, date, comment, splits, tags,
                                  creditCardId, installmentGroupId, installmentNumber, installmentCount, purchaseDate }) {
        const ts = nowMs();
        const cur = one(`SELECT * FROM transactions WHERE id=?`, [id]);
        const nextType = type || (cur && cur.type);
        const nextCard = creditCardId !== undefined ? creditCardId : (cur && cur.credit_card_id);
        const nextAccount = accountId !== undefined ? accountId : (cur && cur.account_id);
        // Se um dos lados foi setado explicitamente, limpa o outro no payload efetivo
        let effectiveAccount = nextAccount;
        let effectiveCard = nextCard;
        if (accountId !== undefined && accountId) { effectiveCard = null; }
        if (creditCardId !== undefined && creditCardId) { effectiveAccount = null; }
        const src = resolveTxSource({
            accountId: effectiveAccount,
            creditCardId: effectiveCard,
            payerId: payerId || (cur && cur.payer_id),
            type: nextType
        });
        run(
            `UPDATE transactions SET type=?, amount=?, payer_id=?, account_id=?, category_id=?, date=?, comment=?,
                credit_card_id=?, installment_group_id=?, installment_number=?, installment_count=?, purchase_date=?,
                updated_at=? WHERE id=?`,
            [
                type, Number(amount), src.payerId, src.accountId, categoryId || null, date, comment || null,
                src.creditCardId,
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
    function cardMembersList(cardId) {
        return rows(
            `SELECT m.*
               FROM credit_card_members ccm
               JOIN members m ON m.id = ccm.member_id AND m.deleted_at IS NULL
              WHERE ccm.deleted_at IS NULL AND ccm.credit_card_id=?
              ORDER BY m.name ASC`,
            [cardId]
        );
    }
    function cardMemberIds(cardId) {
        return cardMembersList(cardId).map(m => m.id);
    }
    /** Cartões disponíveis para um membro (legado sem vínculo aparece para todos). */
    function cardsForMember(memberId) {
        const all = cardsList();
        if (!memberId) return all;
        return all.filter(c => {
            const ids = cardMemberIds(c.id);
            return !ids.length || ids.includes(memberId);
        });
    }
    function _normalizeMemberIds(memberIds) {
        const ids = [...new Set((memberIds || []).map(id => String(id || '').trim()).filter(Boolean))];
        if (!ids.length) throw new Error('Vincule pelo menos um membro ao cartao.');
        for (const mid of ids) {
            const m = one(`SELECT id FROM members WHERE id=? AND deleted_at IS NULL`, [mid]);
            if (!m) throw new Error('Membro vinculado invalido.');
        }
        return ids;
    }
    function _setCardMembers(cardId, memberIds) {
        const ids = _normalizeMemberIds(memberIds);
        const ts = nowMs();
        run(
            `UPDATE credit_card_members SET deleted_at=?, updated_at=?
              WHERE credit_card_id=? AND deleted_at IS NULL`,
            [ts, ts, cardId]
        );
        for (const mid of ids) {
            const existing = one(
                `SELECT id FROM credit_card_members WHERE credit_card_id=? AND member_id=?`,
                [cardId, mid]
            );
            if (existing) {
                run(`UPDATE credit_card_members SET deleted_at=NULL, updated_at=? WHERE id=?`, [ts, existing.id]);
            } else {
                run(
                    `INSERT INTO credit_card_members(id,family_id,credit_card_id,member_id,updated_at)
                     VALUES (?,?,?,?,?)`,
                    [uid(), fid(), cardId, mid, ts]
                );
            }
        }
    }
    async function cardCreate({ name, dueDay, closingDay, color, icon, memberIds }) {
        const d = Number(dueDay), c = Number(closingDay);
        if (!name || !name.trim()) throw new Error('Informe o nome do cartao.');
        if (!Number.isInteger(d) || d < 1 || d > 31) throw new Error('Dia de vencimento invalido (1-31).');
        if (!Number.isInteger(c) || c < 1 || c > 31) throw new Error('Dia de virada da fatura invalido (1-31).');
        const ids = _normalizeMemberIds(memberIds);
        const id = uid(); const ts = nowMs();
        run(
            `INSERT INTO credit_cards(id,family_id,name,due_day,closing_day,color,icon,created_at,updated_at)
             VALUES (?,?,?,?,?,?,?,?,?)`,
            [id, fid(), name.trim(), d, c, color || '#3d5afe', icon || 'card', ts, ts]
        );
        _setCardMembers(id, ids);
        await persist();
        return cardGet(id);
    }
    async function cardUpdate(id, { name, dueDay, closingDay, color, icon, memberIds }) {
        const d = Number(dueDay), c = Number(closingDay);
        if (!name || !name.trim()) throw new Error('Informe o nome do cartao.');
        if (!Number.isInteger(d) || d < 1 || d > 31) throw new Error('Dia de vencimento invalido (1-31).');
        if (!Number.isInteger(c) || c < 1 || c > 31) throw new Error('Dia de virada da fatura invalido (1-31).');
        const ids = _normalizeMemberIds(memberIds);
        run(
            `UPDATE credit_cards SET name=?, due_day=?, closing_day=?, color=?, icon=?, updated_at=? WHERE id=?`,
            [name.trim(), d, c, color || '#3d5afe', icon || 'card', nowMs(), id]
        );
        _setCardMembers(id, ids);
        await persist();
    }
    async function cardDelete(id) {
        const has = one(
            `SELECT 1 AS x FROM transactions WHERE deleted_at IS NULL AND credit_card_id=? LIMIT 1`,
            [id]
        );
        if (has) throw new Error('Existem compras neste cartao. Apague-as antes.');
        const ts = nowMs();
        run(`UPDATE credit_card_members SET deleted_at=?, updated_at=? WHERE credit_card_id=? AND deleted_at IS NULL`, [ts, ts, id]);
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
        amount, payerId, accountId, categoryId, purchaseDate, comment, splits, tags,
        creditCardId, installmentCount, createdByUserId
    }) {
        if (!creditCardId) throw new Error('Selecione o cartao.');
        const src = resolveTxSource({ accountId: null, creditCardId, payerId, type: 'expense' });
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
                    id,family_id,type,amount,payer_id,account_id,category_id,date,comment,
                    credit_card_id,installment_group_id,installment_number,installment_count,purchase_date,
                    created_by_user_id, created_at,updated_at
                 ) VALUES (?,?, 'expense', ?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
                [
                    id, familyId, amt, src.payerId, null, categoryId || null, dates[i], comment || null,
                    src.creditCardId, groupId, i + 1, count, purchaseDate,
                    createdByUserId || null,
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
        let game = null;
        if (created.length) {
            game = await onTransactionCreated({
                txId: created[0], comment, createdByUserId
            });
        }
        await persist();
        return { groupId, ids: created, dates, amounts, _game: game };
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

    // ---- Transfers (entre contas bancarias) ----
    function transfersList() {
        return rows(
            `SELECT tr.*,
                    COALESCE(af.name, mf.name) AS from_name,
                    COALESCE(at.name, mt.name) AS to_name,
                    mf.name AS from_member_name,
                    mt.name AS to_member_name
               FROM transfers tr
          LEFT JOIN bank_accounts af ON af.id = tr.from_account_id
          LEFT JOIN bank_accounts at ON at.id = tr.to_account_id
          LEFT JOIN members mf ON mf.id = tr.from_member_id
          LEFT JOIN members mt ON mt.id = tr.to_member_id
              WHERE tr.deleted_at IS NULL${_viewerMemberId ? ' AND (tr.from_member_id = ? OR tr.to_member_id = ?)' : ''}
           ORDER BY tr.date DESC, tr.created_at DESC`,
            _viewerMemberId ? [_viewerMemberId, _viewerMemberId] : []
        );
    }
    function transferGet(id) {
        return one(`SELECT * FROM transfers WHERE id=? AND deleted_at IS NULL`, [id]);
    }
    function resolveTransferAccounts(fromAccountId, toAccountId) {
        if (!fromAccountId || !toAccountId || fromAccountId === toAccountId) {
            throw new Error('Selecione duas contas distintas.');
        }
        const fromAcc = one(
            `SELECT id, member_id, name, kind, parent_account_id, asset_type
               FROM bank_accounts WHERE id=? AND deleted_at IS NULL`,
            [fromAccountId]
        );
        const toAcc = one(
            `SELECT id, member_id, name, kind, parent_account_id, asset_type
               FROM bank_accounts WHERE id=? AND deleted_at IS NULL`,
            [toAccountId]
        );
        if (!fromAcc || !toAcc) throw new Error('Conta ou ativo nao encontrado.');
        return { fromAcc, toAcc };
    }

    /** Garante categorias Investimentos (despesa e receita) para familias ja existentes. */
    function ensureInvestimentosCategories() {
        const ts = nowMs();
        const familyId = fid();
        const out = { expense: null, income: null };
        for (const type of ['expense', 'income']) {
            let cat = one(
                `SELECT id FROM categories
                  WHERE deleted_at IS NULL AND type=? AND lower(name)=lower('Investimentos')
                  LIMIT 1`,
                [type]
            );
            if (!cat) {
                const id = uid();
                run(
                    `INSERT INTO categories(id,family_id,name,type,icon,color,budget,sort_order,created_at,updated_at)
                     VALUES (?,?,?, ?, 'chart', '#78d68c', NULL, 0, ?, ?)`,
                    [id, familyId, 'Investimentos', type, ts, ts]
                );
                cat = { id };
            }
            out[type] = cat.id;
        }
        return out;
    }

    /** Garante despesa (origem) + receita (destino) vinculadas a transferencia. */
    function syncTransferTransactions(transferId, { fromAcc, toAcc, amount, date, comment }) {
        const txCols = rows(`PRAGMA table_info(transactions)`).map(c => c.name);
        if (!txCols.includes('transfer_id')) return;
        const ts = nowMs();
        const amt = Number(amount);
        const d = date;
        const note = comment || null;
        const involvesAsset = isAssetAccount(fromAcc) || isAssetAccount(toAcc);
        const cats = involvesAsset ? ensureInvestimentosCategories() : { expense: null, income: null };
        const existing = rows(
            `SELECT id, type FROM transactions WHERE transfer_id=? AND deleted_at IS NULL`,
            [transferId]
        );
        const byType = { expense: null, income: null };
        for (const t of existing) {
            if (t.type === 'expense' || t.type === 'income') byType[t.type] = t.id;
        }
        // Remove pernas duplicadas/invalidas
        for (const t of existing) {
            if ((t.type === 'expense' && byType.expense === t.id) || (t.type === 'income' && byType.income === t.id)) continue;
            run(`UPDATE transactions SET deleted_at=?, updated_at=? WHERE id=?`, [ts, ts, t.id]);
        }

        if (byType.expense) {
            run(
                `UPDATE transactions
                    SET amount=?, payer_id=?, account_id=?, date=?, comment=?, category_id=?,
                        credit_card_id=NULL, updated_at=?
                  WHERE id=?`,
                [amt, fromAcc.member_id, fromAcc.id, d, note, cats.expense, ts, byType.expense]
            );
        } else {
            run(
                `INSERT INTO transactions(
                    id,family_id,type,amount,payer_id,account_id,category_id,date,comment,
                    credit_card_id,transfer_id,created_at,updated_at
                 ) VALUES (?,?, 'expense', ?,?,?,?,?,?,NULL,?,?,?)`,
                [uid(), fid(), amt, fromAcc.member_id, fromAcc.id, cats.expense, d, note, transferId, ts, ts]
            );
        }

        if (byType.income) {
            run(
                `UPDATE transactions
                    SET amount=?, payer_id=?, account_id=?, date=?, comment=?, category_id=?,
                        credit_card_id=NULL, updated_at=?
                  WHERE id=?`,
                [amt, toAcc.member_id, toAcc.id, d, note, cats.income, ts, byType.income]
            );
        } else {
            run(
                `INSERT INTO transactions(
                    id,family_id,type,amount,payer_id,account_id,category_id,date,comment,
                    credit_card_id,transfer_id,created_at,updated_at
                 ) VALUES (?,?, 'income', ?,?,?,?,?,?,NULL,?,?,?)`,
                [uid(), fid(), amt, toAcc.member_id, toAcc.id, cats.income, d, note, transferId, ts, ts]
            );
        }
    }

    function softDeleteTransferTransactions(transferId) {
        const txCols = rows(`PRAGMA table_info(transactions)`).map(c => c.name);
        if (!txCols.includes('transfer_id')) return;
        const ts = nowMs();
        run(
            `UPDATE transactions SET deleted_at=?, updated_at=?
              WHERE transfer_id=? AND deleted_at IS NULL`,
            [ts, ts, transferId]
        );
    }

    /** Cria lancamentos espelho para transferencias antigas (uma vez por abertura). */
    function backfillTransferTransactions() {
        if (!_db) return false;
        const txCols = rows(`PRAGMA table_info(transactions)`).map(c => c.name);
        const trCols = rows(`PRAGMA table_info(transfers)`).map(c => c.name);
        if (!txCols.includes('transfer_id') || !trCols.includes('from_account_id')) return false;
        const transfers = rows(
            `SELECT * FROM transfers
              WHERE deleted_at IS NULL
                AND from_account_id IS NOT NULL AND from_account_id != ''
                AND to_account_id IS NOT NULL AND to_account_id != ''`
        );
        let changed = false;
        for (const tr of transfers) {
            const n = one(
                `SELECT COUNT(1) AS c FROM transactions WHERE transfer_id=? AND deleted_at IS NULL`,
                [tr.id]
            );
            if (n && n.c >= 2) continue;
            const fromAcc = one(
                `SELECT id, member_id, name, kind, parent_account_id, asset_type
                   FROM bank_accounts WHERE id=? AND deleted_at IS NULL`,
                [tr.from_account_id]
            );
            const toAcc = one(
                `SELECT id, member_id, name, kind, parent_account_id, asset_type
                   FROM bank_accounts WHERE id=? AND deleted_at IS NULL`,
                [tr.to_account_id]
            );
            if (!fromAcc || !toAcc) continue;
            softDeleteTransferTransactions(tr.id);
            syncTransferTransactions(tr.id, {
                fromAcc, toAcc, amount: tr.amount, date: tr.date, comment: tr.comment
            });
            changed = true;
        }
        return changed;
    }

    async function transferCreate({ fromId, toId, fromAccountId, toAccountId, amount, date, comment }) {
        const fromAccId = fromAccountId || fromId;
        const toAccId = toAccountId || toId;
        const { fromAcc, toAcc } = resolveTransferAccounts(fromAccId, toAccId);
        const id = uid(); const ts = nowMs();
        const amt = Number(amount);
        if (!amt || amt <= 0) throw new Error('Valor invalido.');
        if (!(date || '').trim()) throw new Error('Informe a data de efetivacao.');
        run(
            `INSERT INTO transfers(
                id,family_id,from_member_id,to_member_id,from_account_id,to_account_id,
                amount,date,comment,created_at,updated_at
             ) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
            [id, fid(), fromAcc.member_id, toAcc.member_id, fromAcc.id, toAcc.id, amt, date, comment || null, ts, ts]
        );
        syncTransferTransactions(id, { fromAcc, toAcc, amount: amt, date, comment });
        await persist();
        return transferGet(id);
    }
    async function transferUpdate(id, { fromAccountId, toAccountId, amount, date, comment }) {
        const cur = transferGet(id);
        if (!cur) throw new Error('Transferencia nao encontrada.');
        const fromAccId = fromAccountId || cur.from_account_id;
        const toAccId = toAccountId || cur.to_account_id;
        const { fromAcc, toAcc } = resolveTransferAccounts(fromAccId, toAccId);
        const amt = amount != null ? Number(amount) : Number(cur.amount);
        if (!amt || amt <= 0) throw new Error('Valor invalido.');
        const d = (date != null ? String(date) : cur.date || '').trim();
        if (!d) throw new Error('Informe a data de efetivacao.');
        const c = comment !== undefined ? (comment || null) : cur.comment;
        run(
            `UPDATE transfers
                SET from_member_id=?, to_member_id=?, from_account_id=?, to_account_id=?,
                    amount=?, date=?, comment=?, updated_at=?
              WHERE id=?`,
            [fromAcc.member_id, toAcc.member_id, fromAcc.id, toAcc.id, amt, d, c, nowMs(), id]
        );
        syncTransferTransactions(id, { fromAcc, toAcc, amount: amt, date: d, comment: c });
        await persist();
        return transferGet(id);
    }
    async function transferDelete(id) {
        const ts = nowMs();
        softDeleteTransferTransactions(id);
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

    // Ao mudar, todo aparelho refaz uma vez o pull e o push completos (LWW descarta o que ja
    // existe). v2: o pull filtrava por updated_at e pulava linhas enviadas com atraso.
    const SYNC_EPOCH = 2;

    async function getLastPulledAt(familyId) {
        const fam = await getFamily(familyId);
        return (fam && fam.pullEpoch === SYNC_EPOCH && fam.lastPulledAt) || 0;
    }
    async function setLastPulledAt(familyId, ts) {
        const fam = await getFamily(familyId);
        if (fam) {
            fam.lastPulledAt = ts;
            fam.pullEpoch = SYNC_EPOCH;
            const t = idbTx(_idb, STORE_FAMILIES, 'readwrite');
            await idbPut(t, fam);
        }
    }

    // Marca do push, independente da do pull e no relogio deste aparelho (o mesmo que
    // gera updated_at). Familias antigas sem a marca enviam tudo uma vez; o servidor
    // ignora o que ja tem (LWW) e recebe o que nunca chegou a ser enviado.
    const PUSH_OVERLAP_MS = 30000; // reenvia uma folga (inofensivo) para cobrir updated_at gerado antes de um await
    async function getLastPushedAt(familyId) {
        const fam = await getFamily(familyId);
        return (fam && fam.pushEpoch === SYNC_EPOCH && fam.lastPushedAt) || 0;
    }
    async function setLastPushedAt(familyId, ts) {
        const fam = await getFamily(familyId);
        if (fam) {
            fam.lastPushedAt = ts;
            fam.pushEpoch = SYNC_EPOCH;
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
        // Trocou de familia durante o pull: descarta sem avancar a marca, senao essas
        // mudancas nunca mais seriam baixadas.
        if (_currentFamilyId !== fId || !_db) {
            emitSync({ phase: 'pull', running: false, error: 'familia_trocada' });
            return { ok: false, reason: 'familia_trocada' };
        }
        // Linhas que ja temos (ex.: o eco do nosso proprio push) nao contam nem disparam persist/push.
        let applied = 0;
        if (countChanges(data.changes)) {
            applied = applyServerChanges(data.changes || {});
            if (applied) await persist();
        }
        await setLastPulledAt(fId, data.now);
        emitSync({ phase: 'pull', running: false, applied });
        return { ok: true, applied, now: data.now };
    }

    function countChanges(changes) {
        if (!changes) return 0;
        let n = 0;
        for (const k of Object.keys(changes)) n += (changes[k] || []).length;
        return n;
    }

    /**
     * Aplica o pull numa unica transacao: tudo ou nada (se falhar, o pull e refeito depois).
     * Retorna quantas linhas realmente mudaram.
     */
    function applyServerChanges(changes) {
        let applied = 0;
        const stmts = [];
        const prep = (sql) => { const s = _db.prepare(sql); stmts.push(s); return s; };
        _db.run('BEGIN');
        try {
            for (const t of Object.keys(SYNC_TABLES)) {
                const list = changes[t] || [];
                if (!list.length) continue;
                const cols = SYNC_TABLES[t];
                const rest = cols.filter(c => c !== 'id');
                const sel = prep(`SELECT updated_at FROM ${t} WHERE id=?`);
                const ins = prep(`INSERT INTO ${t}(${cols.join(',')}) VALUES(${cols.map(() => '?').join(',')})`);
                const upd = prep(`UPDATE ${t} SET ${rest.map(c => `${c}=?`).join(',')} WHERE id=?`);
                const val = (row, c) => row[c] === undefined ? null : row[c];
                for (const row of list) {
                    sel.bind([row.id]);
                    const existing = sel.step() ? sel.getAsObject() : null;
                    sel.reset();
                    const ts = Number(row.updated_at) || 0;
                    if (existing && Number(existing.updated_at) >= ts) continue;
                    if (existing) upd.run([...rest.map(c => val(row, c)), row.id]);
                    else ins.run(cols.map(c => val(row, c)));
                    applied++;
                }
            }
            _db.run('COMMIT');
        } catch (e) {
            _db.run('ROLLBACK');
            throw e;
        } finally {
            stmts.forEach(s => s.free());
        }
        return applied;
    }

    async function syncPush(familyId) {
        const fId = familyId || _currentFamilyId;
        if (!fId || !_db) return { ok: false };
        if (_syncing) return { ok: false, reason: 'busy' };
        _syncing = true;
        const since = await getLastPushedAt(fId);
        const startedAt = nowMs();
        const changes = {};
        for (const t of Object.keys(SYNC_TABLES)) {
            const cols = SYNC_TABLES[t];
            // envia tudo que foi modificado depois do ultimo push bem-sucedido
            // (inclusive itens novos com updated_at = agora). O servidor faz LWW.
            if (PRIVATE_TABLES.has(t)) {
                // dados pessoais: so envia o que e do usuario logado (o IndexedDB pode ter
                // linhas de outro usuario que usou o mesmo aparelho ou que foram compartilhadas).
                changes[t] = _currentUserId
                    ? rows(`SELECT ${cols.join(',')} FROM ${t} WHERE updated_at > ? AND owner_user_id = ?`, [since, _currentUserId])
                    : [];
                continue;
            }
            changes[t] = rows(`SELECT ${cols.join(',')} FROM ${t} WHERE updated_at > ?`, [since]);
        }
        const total = countChanges(changes);
        if (!total) { _syncing = false; return { ok: true, pushed: 0 }; }
        emitSync({ phase: 'push', running: true, count: total });
        // Envia em lotes (ex.: importacao de milhares de lancamentos) para nao estourar
        // limite de corpo/tempo da funcao serverless. O servidor e idempotente (LWW).
        const CHUNK = 250;
        const batches = [];
        let cur = {}, curN = 0;
        for (const t of Object.keys(changes)) {
            for (const row of changes[t]) {
                (cur[t] = cur[t] || []).push(row);
                if (++curN >= CHUNK) { batches.push(cur); cur = {}; curN = 0; }
            }
        }
        if (curN) batches.push(cur);

        let data = { applied: 0, skipped: 0, now: 0 };
        for (const part of batches) {
            let res;
            try {
                res = await fetch(`/api/sync?familyId=${encodeURIComponent(fId)}`, {
                    method: 'POST',
                    credentials: 'include',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ changes: part })
                });
            } catch (e) {
                _syncing = false;
                emitSync({ phase: 'push', running: false, error: 'offline' });
                return { ok: false, reason: 'offline' };
            }
            if (!res.ok) {
                _syncing = false;
                emitSync({ phase: 'push', running: false, error: 'http_' + res.status });
                return { ok: false, reason: 'http_' + res.status };
            }
            const d = await res.json();
            data = { applied: data.applied + (d.applied || 0), skipped: data.skipped + (d.skipped || 0), now: d.now };
        }
        _syncing = false;
        // Nao mexe na marca do pull: mudancas de outros aparelhos enviadas antes deste
        // push ainda precisam ser baixadas.
        await setLastPushedAt(fId, startedAt - PUSH_OVERLAP_MS);
        emitSync({ phase: 'push', running: false, applied: data.applied, skipped: data.skipped });
        return { ok: true, ...data };
    }

    async function syncFull(familyId) {
        const r1 = await syncPull(familyId);
        const r2 = await syncPush(familyId);
        return { pull: r1, push: r2 };
    }

    // ---- Gamificação ----
    function isoToday() {
        const d = new Date();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        return `${d.getFullYear()}-${m}-${dd}`;
    }
    function weekKeyFromDate(iso) {
        const d = new Date(String(iso) + 'T12:00:00');
        const day = (d.getDay() + 6) % 7; // seg=0
        d.setDate(d.getDate() - day);
        const m = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        return `${d.getFullYear()}-${m}-${dd}`;
    }
    function levelFromXp(xp) {
        return Math.floor(Math.sqrt(Math.max(0, Number(xp) || 0) / 50)) + 1;
    }
    function titleForLevel(level) {
        if (level >= 8) return 'Lenda da casa';
        if (level >= 5) return 'Guardiao do mes';
        if (level >= 3) return 'Organizador';
        return 'Iniciante';
    }

    async function seedGamificationIfEmpty() {
        if (!_db || !_currentFamilyId) return;
        const familyId = fid();
        const ts = nowMs();
        let settings = one(`SELECT * FROM family_settings WHERE deleted_at IS NULL LIMIT 1`);
        if (!settings) {
            run(
                `INSERT INTO family_settings(id,family_id,gamification_mode,mascot_stage,updated_at) VALUES (?,?, 'coop_board', 0, ?)`,
                [uid(), familyId, ts]
            );
        }
        const badgeCount = one(`SELECT COUNT(1) AS c FROM badges WHERE deleted_at IS NULL`);
        if (!(badgeCount && badgeCount.c > 0)) {
            for (const b of DEFAULT_BADGES) {
                run(
                    `INSERT INTO badges(id,family_id,code,title,icon,rule_hint,updated_at) VALUES (?,?,?,?,?,?,?)`,
                    [uid(), familyId, b.code, b.title, b.icon, b.rule_hint, ts]
                );
            }
        }
        // Acrescenta itens novos do catalogo tambem em familias antigas. O id e derivado do code
        // para que aparelhos diferentes gerem a mesma linha (o sync une em vez de duplicar).
        const haveCodes = new Set(rows(`SELECT DISTINCT code FROM reward_catalog`).map(r => r.code));
        for (const r of DEFAULT_REWARDS) {
            if (haveCodes.has(r.code)) continue;
            run(
                `INSERT OR IGNORE INTO reward_catalog(id,family_id,code,kind,title,cost_coins,min_level,unlock_rule,payload,sort_order,updated_at)
                 VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
                [
                    `rw:${familyId}:${r.code}`, familyId, r.code, r.kind, r.title, r.cost_coins, r.min_level,
                    r.unlock_rule || null, r.payload || null, r.sort_order || 0, ts
                ]
            );
        }
        for (const m of membersList()) await ensureMemberStats(m.id, false);
        const chal = one(`SELECT 1 AS x FROM family_challenges WHERE deleted_at IS NULL AND status='active' LIMIT 1`);
        if (!chal) {
            const today = isoToday();
            run(
                `INSERT INTO family_challenges(id,family_id,code,title,description,target_value,progress_value,status,starts_on,reward_code,created_at,updated_at)
                 VALUES (?,?, 'streak7', '7 dias registrando', 'A familia registra algo por 7 dias seguidos', 7, 0, 'active', ?, 'mascot_hat', ?, ?)`,
                [uid(), familyId, today, ts, ts]
            );
        }
        await persist();
    }

    async function ensureMemberStats(memberId, doPersist = true) {
        let st = one(`SELECT * FROM member_stats WHERE member_id=? AND deleted_at IS NULL`, [memberId]);
        if (st) return st;
        const ts = nowMs();
        const id = uid();
        run(
            `INSERT INTO member_stats(id,family_id,member_id,xp,level,coins,streak_current,streak_best,week_points,week_key,updated_at)
             VALUES (?,?,?,0,1,0,0,0,0,?,?)`,
            [id, fid(), memberId, weekKeyFromDate(isoToday()), ts]
        );
        if (doPersist) await persist();
        return one(`SELECT * FROM member_stats WHERE id=?`, [id]);
    }

    function getMemberStats(memberId) {
        return one(`SELECT * FROM member_stats WHERE member_id=? AND deleted_at IS NULL`, [memberId]);
    }

    async function awardXp({ memberId, source, refId, points, coins, date }) {
        if (!memberId || !(points || coins)) return null;
        const familyId = fid();
        const ts = nowMs();
        const d = date || isoToday();
        const ref = refId || null;
        if (ref) {
            const dup = one(
                `SELECT id FROM xp_events WHERE deleted_at IS NULL AND member_id=? AND source=? AND ref_id=?`,
                [memberId, source, ref]
            );
            if (dup) return null;
        }
        const st = await ensureMemberStats(memberId, false);
        const pts = Number(points) || 0;
        const cns = Number(coins) || 0;
        const wk = weekKeyFromDate(d);
        let weekPoints = Number(st.week_points) || 0;
        if (st.week_key !== wk) weekPoints = 0;
        const xp = (Number(st.xp) || 0) + pts;
        const level = levelFromXp(xp);
        const coinsBal = (Number(st.coins) || 0) + cns;
        weekPoints += pts;
        run(
            `UPDATE member_stats SET xp=?, level=?, coins=?, week_points=?, week_key=?, updated_at=? WHERE id=?`,
            [xp, level, coinsBal, weekPoints, wk, ts, st.id]
        );
        run(
            `INSERT INTO xp_events(id,family_id,member_id,source,ref_id,points,coins,date,created_at,updated_at)
             VALUES (?,?,?,?,?,?,?,?,?,?)`,
            [uid(), familyId, memberId, source, ref, pts, cns, d, ts, ts]
        );
        return { xp, level, coins: coinsBal, weekPoints, points: pts, coinsGained: cns, title: titleForLevel(level) };
    }

    // ---- Check-ins (dia em que o membro REGISTROU algo) ----
    // A fonte da verdade e a tabela de lancamentos (dia local de created_at), nao a data
    // do lancamento: lancar algo retroativo ou parcelas futuras nao falseia o streak, e
    // o placar nao depende de estatisticas gravadas (que podiam ficar defasadas no sync).
    function _localIso(ms) {
        const d = new Date(Number(ms));
        return `${d.getFullYear()}-${_pad2(d.getMonth() + 1)}-${_pad2(d.getDate())}`;
    }
    // Vinculo usuario -> membro (quem CADASTROU o lancamento), cacheado em meta para funcionar offline.
    function _userMemberMap() {
        const r = one(`SELECT value FROM meta WHERE key='member_links'`);
        try { return (r && JSON.parse(r.value)) || {}; } catch (_) { return {}; }
    }
    /** memberToUser: { memberId: userId }. merge=true so atualiza os usuarios informados. */
    async function setMemberLinks(memberToUser, opts) {
        if (!_db) return false;
        const merge = !!(opts && opts.merge);
        const map = merge ? _userMemberMap() : {};
        for (const [mid, uidv] of Object.entries(memberToUser || {})) {
            if (!uidv) continue;
            delete map[uidv];
            for (const u of Object.keys(map)) { if (map[u] === mid) delete map[u]; }
            if (mid) map[uidv] = mid;
        }
        const json = JSON.stringify(map);
        const cur = one(`SELECT value FROM meta WHERE key='member_links'`);
        if (cur && cur.value === json) return false;
        run(`INSERT INTO meta(key,value) VALUES('member_links', ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value`, [json]);
        await persist();
        return true;
    }
    function memberOfUser(userId) {
        return userId ? (_userMemberMap()[userId] || null) : null;
    }
    function _usersOfMember(memberId) {
        const map = _userMemberMap();
        return Object.keys(map).filter(u => map[u] === memberId);
    }
    function checkinDays(memberId) {
        let list;
        if (memberId) {
            const users = _usersOfMember(memberId);
            if (!users.length) return new Set();
            list = rows(
                `SELECT DISTINCT created_at AS t FROM transactions
                  WHERE deleted_at IS NULL AND created_by_user_id IN (${users.map(() => '?').join(',')})`,
                users
            );
        } else {
            list = rows(`SELECT DISTINCT created_at AS t FROM transactions WHERE deleted_at IS NULL`);
        }
        const set = new Set();
        for (const r of list) { if (r.t != null) set.add(_localIso(r.t)); }
        return set;
    }
    function _streakFromSet(set) {
        if (!set.size) return { current: 0, best: 0 };
        let current = 0;
        const cursor = new Date(isoToday() + 'T12:00:00');
        // se nao registrou hoje, o streak ainda esta vivo ate o fim do dia (conta a partir de ontem)
        if (!set.has(isoToday())) cursor.setDate(cursor.getDate() - 1);
        while (set.has(`${cursor.getFullYear()}-${_pad2(cursor.getMonth() + 1)}-${_pad2(cursor.getDate())}`)) {
            current++;
            cursor.setDate(cursor.getDate() - 1);
        }
        const sorted = Array.from(set).sort();
        let best = 1, run = 1;
        for (let i = 1; i < sorted.length; i++) {
            const diff = Math.round((new Date(sorted[i] + 'T12:00:00') - new Date(sorted[i - 1] + 'T12:00:00')) / 86400000);
            if (diff === 1) { run++; best = Math.max(best, run); } else run = 1;
        }
        return { current, best: Math.max(best, current) };
    }
    function computeStreakForMember(memberId) {
        return _streakFromSet(checkinDays(memberId));
    }
    function _monthCount(set, monthKey) {
        let n = 0;
        for (const d of set) if (d.slice(0, 7) === monthKey) n++;
        return n;
    }

    function familyStreak() {
        return _streakFromSet(checkinDays(null)).current;
    }

    // Top 1 do mes anterior ganha moedas (os pontos "resetam" porque o placar so conta o mes atual).
    const MONTH_TOP_COINS = 10;
    const MONTH_TOP_MAX_CATCHUP = 12;
    /** Retorna os premios concedidos agora: [{ month, memberId, coins }]. Idempotente. */
    async function processMonthlyTop() {
        if (!_db || !_currentFamilyId) return [];
        const members = membersList();
        if (!members.length) return [];
        const sets = new Map(members.map(m => [m.id, checkinDays(m.id)]));
        const cur = pbMonthKey();
        let first = cur;
        for (const set of sets.values()) for (const d of set) { if (d.slice(0, 7) < first) first = d.slice(0, 7); }
        const earliest = pbShiftMonth(cur, -MONTH_TOP_MAX_CATCHUP);
        let m = first < earliest ? earliest : first;
        const awards = [];
        let changed = false;
        for (; m < cur; m = pbShiftMonth(m, 1)) {
            const counts = members.map(mb => ({ id: mb.id, n: _monthCount(sets.get(mb.id), m) }));
            const top = Math.max(0, ...counts.map(c => c.n));
            if (top <= 0) continue;
            for (const c of counts) {
                if (c.n !== top) continue; // empate: todos os primeiros colocados ganham
                const evId = `month_top_${c.id}_${m}`;
                const done = one(
                    `SELECT id FROM xp_events WHERE id=? OR (member_id=? AND source='month_top' AND ref_id=?)`,
                    [evId, c.id, m]
                );
                if (done) continue;
                const ts = nowMs();
                const st = await ensureMemberStats(c.id, false);
                run(`UPDATE member_stats SET coins=?, updated_at=? WHERE id=?`,
                    [(Number(st.coins) || 0) + MONTH_TOP_COINS, ts, st.id]);
                run(
                    `INSERT INTO xp_events(id,family_id,member_id,source,ref_id,points,coins,date,created_at,updated_at)
                     VALUES (?,?,?,?,?,0,?,?,?,?)`,
                    [evId, fid(), c.id, 'month_top', m, MONTH_TOP_COINS, `${pbShiftMonth(m, 1)}-01`, ts, ts]
                );
                awards.push({ month: m, memberId: c.id, coins: MONTH_TOP_COINS });
                changed = true;
            }
        }
        if (changed) await persist();
        return awards;
    }

    async function refreshMemberStreak(memberId) {
        const st = await ensureMemberStats(memberId, false);
        const s = computeStreakForMember(memberId);
        const best = Math.max(Number(st.streak_best) || 0, s.best);
        run(
            `UPDATE member_stats SET streak_current=?, streak_best=?, updated_at=? WHERE id=?`,
            [s.current, best, nowMs(), st.id]
        );
        if (s.current >= 7) await grantBadge(memberId, 'streak_7');
        return { current: s.current, best };
    }

    async function grantBadge(memberId, badgeCode) {
        const exists = one(
            `SELECT id FROM member_badges WHERE deleted_at IS NULL AND member_id=? AND badge_code=?`,
            [memberId, badgeCode]
        );
        if (exists) return false;
        const ts = nowMs();
        run(
            `INSERT INTO member_badges(id,family_id,member_id,badge_code,earned_at,updated_at) VALUES (?,?,?,?,?,?)`,
            [uid(), fid(), memberId, badgeCode, ts, ts]
        );
        return true;
    }

    // Pontos e moedas vao para quem CADASTROU o lancamento (nao para o membro vinculado a ele),
    // contando o dia do cadastro: 1 por dia por membro.
    async function onTransactionCreated({ txId, comment, createdByUserId }) {
        try {
            await seedGamificationIfEmpty();
            const memberId = memberOfUser(createdByUserId);
            const d = isoToday();
            const gained = [];
            let streak = null;
            if (memberId) {
                const daily = await awardXp({
                    memberId, source: 'daily_tx', refId: `daily:${memberId}:${d}`,
                    points: 10, coins: 1, date: d
                });
                if (daily) gained.push({ ...daily, reason: '1o cadastro do dia' });
                if (comment && String(comment).trim()) {
                    const q = await awardXp({
                        memberId, source: 'quality_tx', refId: `quality:${txId}`,
                        points: 2, coins: 0, date: d
                    });
                    if (q) gained.push({ ...q, reason: 'comentario' });
                }
                streak = await refreshMemberStreak(memberId);
                const txCount = one(
                    `SELECT COUNT(1) AS c FROM transactions WHERE deleted_at IS NULL AND created_by_user_id=?`,
                    [createdByUserId]
                );
                if (txCount && txCount.c === 1) await grantBadge(memberId, 'first_tx');
            }

            // familia: todos os membros cadastraram algo hoje
            const members = membersList();
            if (memberId && members.length > 1) {
                const all = members.every(m => checkinDays(m.id).has(d));
                if (all) {
                    for (const m of members) {
                        const g = await awardXp({
                            memberId: m.id, source: 'family_day', refId: `family_day:${d}`,
                            points: 20, coins: 5, date: d
                        });
                        if (g) gained.push({ ...g, reason: 'dia em familia', memberId: m.id });
                        await grantBadge(m.id, 'family_day');
                    }
                }
            }

            // desafio streak7
            const fStreak = familyStreak();
            const chal = one(`SELECT * FROM family_challenges WHERE deleted_at IS NULL AND status='active' AND code='streak7' LIMIT 1`);
            if (chal) {
                const prog = Math.min(Number(chal.target_value) || 7, fStreak);
                const ts = nowMs();
                if (prog !== Number(chal.progress_value)) {
                    run(`UPDATE family_challenges SET progress_value=?, updated_at=? WHERE id=?`, [prog, ts, chal.id]);
                }
                if (prog >= (Number(chal.target_value) || 7)) {
                    run(`UPDATE family_challenges SET status='completed', progress_value=?, updated_at=? WHERE id=?`, [prog, ts, chal.id]);
                    for (const m of members) {
                        if (chal.reward_code) await grantInventory(m.id, chal.reward_code, 'challenge');
                    }
                    // sobe mascote
                    const set = one(`SELECT * FROM family_settings WHERE deleted_at IS NULL LIMIT 1`);
                    if (set) {
                        run(`UPDATE family_settings SET mascot_stage=?, updated_at=? WHERE id=?`,
                            [Math.min(3, (Number(set.mascot_stage) || 0) + 1), ts, set.id]);
                    }
                }
            }

            return { gained, streak, familyStreak: fStreak };
        } catch (e) {
            console.warn('gamification side-effect failed', e);
            return null;
        }
    }

    async function grantInventory(memberId, rewardCode, source) {
        const exists = one(
            `SELECT id FROM member_inventory WHERE deleted_at IS NULL AND member_id=? AND reward_code=?`,
            [memberId, rewardCode]
        );
        if (exists) return false;
        const ts = nowMs();
        run(
            `INSERT INTO member_inventory(id,family_id,member_id,reward_code,source,acquired_at,updated_at)
             VALUES (?,?,?,?,?,?,?)`,
            [uid(), fid(), memberId, rewardCode, source || 'shop', ts, ts]
        );
        return true;
    }

    function budgetProgress(filters) {
        const f = filters || {};
        const range = f.from && f.to ? { from: f.from, to: f.to } : monthRange();
        const cats = categoriesList('expense').filter(c => c.budget != null && Number(c.budget) > 0);
        return cats.map(c => {
            const spentRow = one(
                `SELECT COALESCE(SUM(amount),0) AS v FROM transactions
                  WHERE deleted_at IS NULL AND type='expense' AND category_id=? AND date>=? AND date<=?`,
                [c.id, range.from, range.to]
            );
            const spent = Number(spentRow && spentRow.v) || 0;
            const budget = Number(c.budget);
            const pct = budget > 0 ? Math.round((spent / budget) * 100) : 0;
            let status = 'ok';
            if (pct >= 100) status = 'over';
            else if (pct >= 80) status = 'warn';
            return { category_id: c.id, name: c.name, icon: c.icon, color: c.color, budget, spent, pct, status };
        }).sort((a, b) => b.pct - a.pct);
    }

    function monthRange(anchor) {
        const a = anchor ? new Date(anchor) : new Date();
        const from = new Date(a.getFullYear(), a.getMonth(), 1);
        const to = new Date(a.getFullYear(), a.getMonth() + 1, 0);
        const fmt = (d) => {
            const m = String(d.getMonth() + 1).padStart(2, '0');
            const dd = String(d.getDate()).padStart(2, '0');
            return `${d.getFullYear()}-${m}-${dd}`;
        };
        return { from: fmt(from), to: fmt(to) };
    }

    function onboardingStatus() {
        const members = membersList();
        const txN = one(`SELECT COUNT(1) AS c FROM transactions WHERE deleted_at IS NULL`);
        const budgetN = one(`SELECT COUNT(1) AS c FROM categories WHERE deleted_at IS NULL AND budget IS NOT NULL AND budget > 0`);
        const kindsSet = members.some(m => m.kind && m.kind !== 'adult') || members.length > 0;
        return {
            hasMember: members.length > 0,
            hasTx: !!(txN && txN.c > 0),
            hasBudget: !!(budgetN && budgetN.c > 0),
            hasKinds: kindsSet,
            done: members.length > 0 && !!(txN && txN.c > 0) && !!(budgetN && budgetN.c > 0)
        };
    }

    // Placar do mes: 1 ponto por dia em que o membro registrou algo; zera todo dia 1.
    function weekBoard() {
        const mk = pbMonthKey();
        const members = membersList();
        return members.map(m => {
            const base = getMemberStats(m.id) || { xp: 0, level: 1, coins: 0 };
            const set = checkinDays(m.id);
            const streak = _streakFromSet(set);
            const points = _monthCount(set, mk);
            return {
                member: m,
                stats: { ...base, streak_current: streak.current, streak_best: Math.max(Number(base.streak_best) || 0, streak.best) },
                points,
                weekPoints: points,
                streak: streak.current,
                title: titleForLevel(Number(base.level) || 1)
            };
        }).sort((a, b) => b.points - a.points || b.streak - a.streak);
    }

    // Cada aparelho semeia o catalogo com ids proprios; depois do sync o mesmo code pode
    // aparecer varias vezes, entao sempre consideramos uma linha por code.
    const REWARD_CATALOG_UNIQUE = `SELECT * FROM reward_catalog WHERE deleted_at IS NULL AND id IN (
        SELECT MIN(id) FROM reward_catalog WHERE deleted_at IS NULL GROUP BY code)`;

    function rewardsList() {
        return rows(`${REWARD_CATALOG_UNIQUE} ORDER BY sort_order ASC, title ASC`);
    }
    /** Itens equipados de todos os membros: [{ member_id, slot, reward_code, kind, payload }] (o mais recente por slot). */
    function loadoutAll() {
        return rows(
            `SELECT l.member_id, l.slot, l.reward_code, c.kind, c.payload
               FROM member_loadout l
               JOIN (${REWARD_CATALOG_UNIQUE}) c ON c.code = l.reward_code
              WHERE l.deleted_at IS NULL AND l.reward_code IS NOT NULL
              ORDER BY l.updated_at ASC`
        );
    }
    function inventoryList(memberId) {
        return rows(
            `SELECT * FROM member_inventory WHERE deleted_at IS NULL AND member_id=? ORDER BY acquired_at DESC`,
            [memberId]
        );
    }
    function loadoutList(memberId) {
        return rows(
            `SELECT * FROM member_loadout WHERE deleted_at IS NULL AND member_id=?`,
            [memberId]
        );
    }

    async function buyReward(memberId, rewardCode) {
        const item = one(`SELECT * FROM reward_catalog WHERE deleted_at IS NULL AND code=?`, [rewardCode]);
        if (!item) throw new Error('Item nao encontrado.');
        if (item.unlock_rule === 'challenge') throw new Error('Este item so sai de desafio.');
        const st = await ensureMemberStats(memberId, false);
        if ((Number(st.level) || 1) < (Number(item.min_level) || 1)) throw new Error('Nivel insuficiente.');
        const cost = Number(item.cost_coins) || 0;
        if ((Number(st.coins) || 0) < cost) throw new Error('FinCoins insuficientes.');
        const owned = one(
            `SELECT id FROM member_inventory WHERE deleted_at IS NULL AND member_id=? AND reward_code=?`,
            [memberId, rewardCode]
        );
        if (owned) throw new Error('Voce ja tem este item.');
        const ts = nowMs();
        run(`UPDATE member_stats SET coins=?, updated_at=? WHERE id=?`, [(Number(st.coins) || 0) - cost, ts, st.id]);
        await grantInventory(memberId, rewardCode, 'shop');
        await persist();
        return true;
    }

    async function equipReward(memberId, rewardCode) {
        const item = one(`SELECT * FROM reward_catalog WHERE deleted_at IS NULL AND code=?`, [rewardCode]);
        if (!item) throw new Error('Item nao encontrado.');
        const owned = one(
            `SELECT id FROM member_inventory WHERE deleted_at IS NULL AND member_id=? AND reward_code=?`,
            [memberId, rewardCode]
        );
        if (!owned) throw new Error('Item nao esta no inventario.');
        const slotMap = {
            frame: 'avatar_frame', title: 'title', accent: 'accent',
            goal_skin: 'goal_skin', celebration: 'celebration', mascot_acc: 'mascot', sticker: 'sticker'
        };
        const slot = slotMap[item.kind] || item.kind;
        const ts = nowMs();
        const cur = one(
            `SELECT * FROM member_loadout WHERE deleted_at IS NULL AND member_id=? AND slot=? ORDER BY updated_at DESC`,
            [memberId, slot]
        );
        if (cur) {
            run(`UPDATE member_loadout SET reward_code=?, updated_at=? WHERE id=?`, [rewardCode, ts, cur.id]);
            run(
                `UPDATE member_loadout SET deleted_at=?, updated_at=? WHERE deleted_at IS NULL AND member_id=? AND slot=? AND id<>?`,
                [ts, ts, memberId, slot, cur.id]
            );
        } else {
            run(
                `INSERT INTO member_loadout(id,family_id,member_id,slot,reward_code,updated_at) VALUES (?,?,?,?,?,?)`,
                [uid(), fid(), memberId, slot, rewardCode, ts]
            );
        }
        await persist();
        return true;
    }

    async function unequipReward(memberId, rewardCode) {
        const ts = nowMs();
        run(
            `UPDATE member_loadout SET deleted_at=?, updated_at=? WHERE deleted_at IS NULL AND member_id=? AND reward_code=?`,
            [ts, ts, memberId, rewardCode]
        );
        await persist();
        return true;
    }

    function goalsList() {
        return rows(`SELECT * FROM goals WHERE deleted_at IS NULL AND status != 'archived' ORDER BY created_at DESC`);
    }
    async function goalCreate({ title, targetAmount, memberId, deadline }) {
        const id = uid(); const ts = nowMs();
        run(
            `INSERT INTO goals(id,family_id,title,target_amount,current_amount,member_id,deadline,status,created_at,updated_at)
             VALUES (?,?,?,?,0,?,?,'open',?,?)`,
            [id, fid(), title, Number(targetAmount), memberId || null, deadline || null, ts, ts]
        );
        await persist();
        return one(`SELECT * FROM goals WHERE id=?`, [id]);
    }
    async function goalContribute({ goalId, memberId, amount, date, comment }) {
        const g = one(`SELECT * FROM goals WHERE id=? AND deleted_at IS NULL`, [goalId]);
        if (!g) throw new Error('Meta nao encontrada.');
        const amt = Number(amount);
        if (!(amt > 0)) throw new Error('Valor invalido.');
        const id = uid(); const ts = nowMs();
        const d = date || isoToday();
        run(
            `INSERT INTO goal_contributions(id,family_id,goal_id,member_id,amount,date,comment,created_at,updated_at)
             VALUES (?,?,?,?,?,?,?,?,?)`,
            [id, fid(), goalId, memberId || null, amt, d, comment || null, ts, ts]
        );
        const next = (Number(g.current_amount) || 0) + amt;
        const status = next >= Number(g.target_amount) ? 'done' : 'open';
        run(`UPDATE goals SET current_amount=?, status=?, updated_at=? WHERE id=?`, [next, status, ts, goalId]);
        if (memberId) {
            await awardXp({ memberId, source: 'goal_contrib', refId: `goal:${id}`, points: 10, coins: 4, date: d });
            if (next >= Number(g.target_amount) * 0.5) await grantBadge(memberId, 'goal_50');
            if (status === 'done') await grantBadge(memberId, 'goal_done');
        }
        await persist();
        return one(`SELECT * FROM goals WHERE id=?`, [goalId]);
    }

    function missionsList(filters) {
        const f = filters || {};
        const where = ['deleted_at IS NULL'];
        const params = [];
        if (f.memberId) { where.push('assigned_member_id=?'); params.push(f.memberId); }
        if (f.status) { where.push('status=?'); params.push(f.status); }
        return rows(`SELECT * FROM missions WHERE ${where.join(' AND ')} ORDER BY created_at DESC`, params);
    }
    async function missionCreate({ title, description, assignedMemberId, xpReward, coinsReward, moneyReward, dueDate, createdByUserId, rewardCode }) {
        if (!assignedMemberId) throw new Error('Selecione o membro.');
        const id = uid(); const ts = nowMs();
        run(
            `INSERT INTO missions(id,family_id,title,description,xp_reward,coins_reward,money_reward,reward_code,assigned_member_id,created_by_user_id,status,due_date,created_at,updated_at)
             VALUES (?,?,?,?,?,?,?,?,?,?,'open',?,?,?)`,
            [
                id, fid(), title, description || null,
                xpReward != null ? Number(xpReward) : 15,
                coinsReward != null ? Number(coinsReward) : 5,
                moneyReward != null && moneyReward !== '' ? Number(moneyReward) : null,
                rewardCode || null, assignedMemberId, createdByUserId || null,
                dueDate || null, ts, ts
            ]
        );
        await persist();
        return one(`SELECT * FROM missions WHERE id=?`, [id]);
    }
    async function missionMarkDone(id) {
        const m = one(`SELECT * FROM missions WHERE id=? AND deleted_at IS NULL`, [id]);
        if (!m) throw new Error('Missao nao encontrada.');
        if (m.status !== 'open') throw new Error('Missao nao esta aberta.');
        run(`UPDATE missions SET status='done_pending', updated_at=? WHERE id=?`, [nowMs(), id]);
        await persist();
        return one(`SELECT * FROM missions WHERE id=?`, [id]);
    }
    async function missionApprove(id, { fromMemberId } = {}) {
        const m = one(`SELECT * FROM missions WHERE id=? AND deleted_at IS NULL`, [id]);
        if (!m) throw new Error('Missao nao encontrada.');
        if (m.status !== 'done_pending' && m.status !== 'open') throw new Error('Nada para aprovar.');
        const ts = nowMs();
        run(`UPDATE missions SET status='approved', updated_at=? WHERE id=?`, [ts, id]);
        await awardXp({
            memberId: m.assigned_member_id,
            source: 'mission',
            refId: `mission:${id}`,
            points: Number(m.xp_reward) || 15,
            coins: Number(m.coins_reward) || 5,
            date: isoToday()
        });
        await grantBadge(m.assigned_member_id, 'mission_ace');
        if (m.reward_code) await grantInventory(m.assigned_member_id, m.reward_code, 'challenge');
        if (m.money_reward && Number(m.money_reward) > 0 && fromMemberId) {
            await transferCreate({
                fromId: fromMemberId,
                toId: m.assigned_member_id,
                amount: Number(m.money_reward),
                date: isoToday(),
                comment: `Missao: ${m.title}`
            });
        } else {
            await persist();
        }
        return one(`SELECT * FROM missions WHERE id=?`, [id]);
    }
    async function missionReject(id) {
        run(`UPDATE missions SET status='rejected', updated_at=? WHERE id=?`, [nowMs(), id]);
        await persist();
    }

    function challengesList() {
        return rows(`SELECT * FROM family_challenges WHERE deleted_at IS NULL ORDER BY created_at DESC`);
    }
    function familySettingsGet() {
        return one(`SELECT * FROM family_settings WHERE deleted_at IS NULL LIMIT 1`);
    }
    function homeHud() {
        const board = weekBoard();
        const fStreak = familyStreak();
        const budgets = budgetProgress();
        const over = budgets.filter(b => b.status !== 'ok');
        const goals = goalsList().filter(g => g.status === 'open');
        const missions = missionsList({ status: 'open' }).concat(missionsList({ status: 'done_pending' }));
        const chal = one(`SELECT * FROM family_challenges WHERE deleted_at IS NULL AND status='active' ORDER BY created_at DESC LIMIT 1`);
        const settings = familySettingsGet();
        const onboarding = onboardingStatus();
        return {
            familyStreak: fStreak,
            board,
            budgets,
            budgetAlerts: over.slice(0, 3),
            featuredGoal: goals[0] || null,
            openMissions: missions.slice(0, 5),
            challenge: chal,
            mascotStage: settings ? Number(settings.mascot_stage) || 0 : 0,
            gamificationMode: settings ? settings.gamification_mode : 'coop_board',
            onboarding
        };
    }

    // ---- Orcamento pessoal ----
    // Um orcamento por usuario/familia: renda mensal + % por categoria de despesa.
    // visibility 'private' => so o dono ve (o servidor nem entrega aos outros);
    // visibility 'family'  => toda a familia ve (somente leitura para os demais).
    // Premio: PB_REWARD_COINS moedas no dia 1 do mes seguinte se TODAS as categorias
    // ficaram dentro do limite (e houve ao menos 1 despesa do membro no mes).
    const PB_REWARD_COINS = 30;
    const PB_MAX_CATCHUP_MONTHS = 12;

    function setCurrentUser(userId) { _currentUserId = userId || null; }
    function setViewerScope(memberId) { _viewerMemberId = memberId || null; }

    function _pad2(n) { return String(n).padStart(2, '0'); }
    function pbMonthKey(date) {
        const d = date || new Date();
        return `${d.getFullYear()}-${_pad2(d.getMonth() + 1)}`;
    }
    function pbShiftMonth(key, delta) {
        const [y, m] = String(key).split('-').map(Number);
        return pbMonthKey(new Date(y, (m - 1) + delta, 1));
    }
    function pbMonthBounds(key) {
        const [y, m] = String(key).split('-').map(Number);
        const last = new Date(y, m, 0).getDate();
        return { from: `${key}-01`, to: `${key}-${_pad2(last)}` };
    }
    function _round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }

    /** Itens do orcamento (ignora categorias apagadas e duplicatas de edicoes concorrentes). */
    function _pbItems(budget) {
        const raw = rows(
            `SELECT i.*, c.name AS category_name, c.icon AS category_icon, c.color AS category_color
               FROM personal_budget_items i
         INNER JOIN categories c ON c.id = i.category_id AND c.deleted_at IS NULL
              WHERE i.deleted_at IS NULL AND i.budget_id = ? AND i.owner_user_id = ?
              ORDER BY i.percent DESC, c.name ASC`,
            [budget.id, budget.owner_user_id]
        );
        const seen = new Set();
        const out = [];
        for (const it of raw.sort((a, b) => (b.updated_at || 0) - (a.updated_at || 0))) {
            if (seen.has(it.category_id)) continue;
            seen.add(it.category_id);
            out.push(it);
        }
        return out.sort((a, b) => (b.percent - a.percent) || String(a.category_name).localeCompare(String(b.category_name)));
    }

    function pbGet(userId) {
        if (!userId) return null;
        const b = one(
            `SELECT * FROM personal_budgets WHERE deleted_at IS NULL AND owner_user_id=? ORDER BY updated_at DESC LIMIT 1`,
            [userId]
        );
        if (!b) return null;
        b.items = _pbItems(b);
        return b;
    }

    /** Orcamentos de OUTROS membros que foram compartilhados com a familia (somente leitura). */
    function pbListShared(userId) {
        const list = rows(
            `SELECT * FROM personal_budgets
              WHERE deleted_at IS NULL AND visibility='family' AND owner_user_id <> ?
              ORDER BY updated_at DESC`,
            [userId || '']
        );
        const seenOwner = new Set();
        const out = [];
        for (const b of list) {
            if (seenOwner.has(b.owner_user_id)) continue;
            seenOwner.add(b.owner_user_id);
            b.items = _pbItems(b);
            const m = one(`SELECT * FROM members WHERE id=?`, [b.member_id]);
            b.member = m || null;
            out.push(b);
        }
        return out;
    }

    async function pbSave({ userId, memberId, income, visibility, items }) {
        if (!userId) throw new Error('Voce precisa estar logado.');
        if (!memberId) throw new Error('Vincule seu perfil de membro antes de criar o orcamento.');
        const inc = _round2(income);
        if (!(inc > 0)) throw new Error('Informe quanto voce ganha por mes.');
        const vis = visibility === 'family' ? 'family' : 'private';
        const list = (items || []).map(i => ({ categoryId: i.categoryId, percent: _round2(i.percent) }));
        if (!list.length) throw new Error('Adicione pelo menos uma categoria.');
        const seen = new Set();
        let sum = 0;
        for (const it of list) {
            if (!it.categoryId) throw new Error('Escolha a categoria de cada linha.');
            if (!(it.percent > 0)) throw new Error('Cada categoria precisa de um percentual maior que zero.');
            if (seen.has(it.categoryId)) throw new Error('Ha categorias repetidas no orcamento.');
            seen.add(it.categoryId);
            const cat = one(`SELECT id, type FROM categories WHERE id=? AND deleted_at IS NULL`, [it.categoryId]);
            if (!cat || cat.type !== 'expense') throw new Error('Use apenas categorias de despesa.');
            sum += it.percent;
        }
        if (sum > 100.001) throw new Error(`A soma dos percentuais (${_round2(sum)}%) passa de 100%.`);

        const ts = nowMs();
        let b = one(
            `SELECT * FROM personal_budgets WHERE deleted_at IS NULL AND owner_user_id=? ORDER BY updated_at DESC LIMIT 1`,
            [userId]
        );
        if (b) {
            run(
                `UPDATE personal_budgets SET member_id=?, monthly_income=?, visibility=?, updated_at=? WHERE id=?`,
                [memberId, inc, vis, ts, b.id]
            );
        } else {
            const id = uid();
            run(
                `INSERT INTO personal_budgets(id,family_id,owner_user_id,member_id,monthly_income,visibility,start_month,created_at,updated_at)
                 VALUES (?,?,?,?,?,?,?,?,?)`,
                [id, fid(), userId, memberId, inc, vis, pbMonthKey(), ts, ts]
            );
            b = one(`SELECT * FROM personal_budgets WHERE id=?`, [id]);
        }

        // itens: atualiza os existentes, cria os novos, apaga (soft) os removidos
        const current = rows(
            `SELECT * FROM personal_budget_items WHERE deleted_at IS NULL AND budget_id=? AND owner_user_id=?`,
            [b.id, userId]
        );
        const keep = new Set();
        for (const it of list) {
            const same = current.filter(c => c.category_id === it.categoryId)
                .sort((a, c) => (c.updated_at || 0) - (a.updated_at || 0));
            if (same.length) {
                keep.add(same[0].id);
                run(
                    `UPDATE personal_budget_items SET percent=?, visibility=?, updated_at=? WHERE id=?`,
                    [it.percent, vis, ts, same[0].id]
                );
            } else {
                const iid = uid();
                keep.add(iid);
                run(
                    `INSERT INTO personal_budget_items(id,family_id,budget_id,owner_user_id,category_id,percent,visibility,updated_at)
                     VALUES (?,?,?,?,?,?,?,?)`,
                    [iid, fid(), b.id, userId, it.categoryId, it.percent, vis, ts]
                );
            }
        }
        for (const c of current) {
            if (keep.has(c.id)) continue;
            run(`UPDATE personal_budget_items SET deleted_at=?, visibility=?, updated_at=? WHERE id=?`, [ts, vis, ts, c.id]);
        }
        await persist();
        return pbGet(userId);
    }

    async function pbDelete(userId) {
        const b = one(
            `SELECT * FROM personal_budgets WHERE deleted_at IS NULL AND owner_user_id=? ORDER BY updated_at DESC LIMIT 1`,
            [userId]
        );
        if (!b) return false;
        const ts = nowMs();
        // volta para 'private' ao apagar: quem ja recebeu a copia compartilhada a perde no proximo sync
        run(`UPDATE personal_budget_items SET deleted_at=?, visibility='private', updated_at=? WHERE budget_id=? AND owner_user_id=? AND deleted_at IS NULL`,
            [ts, ts, b.id, userId]);
        run(`UPDATE personal_budgets SET deleted_at=?, visibility='private', updated_at=? WHERE id=?`, [ts, ts, b.id]);
        await persist();
        return true;
    }

    /** Situacao de um orcamento em um mes (YYYY-MM): gasto x limite por categoria. */
    function pbEvaluate(budget, month) {
        const m = month || pbMonthKey();
        const { from, to } = pbMonthBounds(m);
        const memberId = budget.member_id;
        const spentBy = {};
        for (const r of txAggregateByCategory({ type: 'expense', from, to, memberId, unscoped: true })) {
            spentBy[r.category_id] = Number(r.total) || 0;
        }
        const income = Number(budget.monthly_income) || 0;
        const lines = (budget.items || []).map(it => {
            const percent = Number(it.percent) || 0;
            const limit = _round2(income * percent / 100);
            const spent = _round2(spentBy[it.category_id] || 0);
            const pct = limit > 0 ? Math.round((spent / limit) * 100) : (spent > 0 ? 999 : 0);
            const over = spent > limit + 0.004;
            return {
                category_id: it.category_id,
                name: it.category_name,
                icon: it.category_icon,
                color: it.category_color,
                percent, limit, spent, pct,
                remaining: _round2(limit - spent),
                status: over ? 'over' : (pct >= 80 ? 'warn' : 'ok')
            };
        });
        const totalPercent = _round2(lines.reduce((s, l) => s + l.percent, 0));
        return {
            month: m, from, to, income, lines,
            totalPercent,
            freePercent: _round2(100 - totalPercent),
            plannedTotal: _round2(lines.reduce((s, l) => s + l.limit, 0)),
            spentTotal: _round2(lines.reduce((s, l) => s + l.spent, 0)),
            hasSpending: txTotal({ type: 'expense', from, to, memberId, unscoped: true }) > 0,
            withinBudget: lines.length > 0 && lines.every(l => l.status !== 'over')
        };
    }

    /** Historico de meses encerrados (mais recente primeiro): premiado, nao premiado ou ainda nao apurado. */
    function pbHistory(budget) {
        if (!budget) return [];
        const cur = pbMonthKey();
        let m = budget.start_month || cur;
        const earliest = pbShiftMonth(cur, -PB_MAX_CATCHUP_MONTHS);
        if (m < earliest) m = earliest;
        const out = [];
        for (; m < cur; m = pbShiftMonth(m, 1)) {
            const ev = one(
                `SELECT coins FROM xp_events WHERE deleted_at IS NULL AND member_id=? AND source='personal_budget' AND ref_id=?`,
                [budget.member_id, `${budget.id}:${m}`]
            );
            out.push({
                month: m,
                settled: !!ev,
                rewarded: !!(ev && Number(ev.coins) > 0),
                coins: ev ? Number(ev.coins) || 0 : 0
            });
        }
        return out.reverse();
    }

    /**
     * Apura os meses ja encerrados do orcamento do usuario e paga o premio.
     * Cada mes e apurado UMA vez (registro em xp_events com id deterministico, entao
     * dois aparelhos nao pagam duas vezes e editar o orcamento depois nao "reabre" o mes).
     * Retorna a lista de premios concedidos agora: [{ month, coins }].
     */
    async function pbProcessRewards(userId) {
        const b = pbGet(userId);
        if (!b || !b.member_id || !((Number(b.monthly_income) || 0) > 0) || !b.items.length) return [];
        const cur = pbMonthKey();
        let m = b.start_month || cur;
        const earliest = pbShiftMonth(cur, -PB_MAX_CATCHUP_MONTHS);
        if (m < earliest) m = earliest;

        const awards = [];
        let changed = false;
        for (; m < cur; m = pbShiftMonth(m, 1)) {
            const ref = `${b.id}:${m}`;
            const evId = `pb_${b.id}_${m}`;
            const done = one(
                `SELECT id FROM xp_events WHERE id=? OR (member_id=? AND source='personal_budget' AND ref_id=?)`,
                [evId, b.member_id, ref]
            );
            if (done) continue;

            const ev = pbEvaluate(b, m);
            const win = ev.withinBudget && ev.hasSpending;
            const ts = nowMs();
            const coins = win ? PB_REWARD_COINS : 0;
            if (win) {
                const st = await ensureMemberStats(b.member_id, false);
                run(
                    `UPDATE member_stats SET coins=?, updated_at=? WHERE id=?`,
                    [(Number(st.coins) || 0) + coins, ts, st.id]
                );
                awards.push({ month: m, coins });
            }
            // Registro de apuracao (coins=0 quando nao cumpriu). Data = dia 1 do mes seguinte.
            run(
                `INSERT INTO xp_events(id,family_id,member_id,source,ref_id,points,coins,date,created_at,updated_at)
                 VALUES (?,?,?,?,?,0,?,?,?,?)`,
                [evId, fid(), b.member_id, 'personal_budget', ref, coins, `${pbShiftMonth(m, 1)}-01`, ts, ts]
            );
            changed = true;
        }
        if (changed) await persist();
        return awards;
    }

    // ---- Public ----
    global.FinDB = {
        init,
        // familias
        listFamilies, getCurrentFamilyId, setCurrentFamilyId,
        getFamily, upsertFamily, removeLocalFamily, hasFamilyDb,
        openFamily, exportCurrent, seedDefaultsIfEmpty, seedGamificationIfEmpty,
        // settings
        getAppSetting, setAppSetting,
        // entidades
        members:    {
            list: membersList, create: memberCreate, update: memberUpdate, remove: memberDelete,
            updateDefaultSplits: membersUpdateDefaultSplits
        },
        accounts:   {
            list: accountsList, get: accountGet, create: accountCreate, update: accountUpdate,
            remove: accountDelete, forMember: accountsForMember, assetsOf: assetsForAccount,
            balance: accountBalance, isAsset: isAssetAccount, assetTypes: ASSET_TYPES
        },
        categories: {
            list: categoriesList, create: categoryCreate, update: categoryUpdate, remove: categoryDelete,
            suggestIcon: suggestCategoryIcon
        },
        cards:      {
            list: cardsList, get: cardGet, create: cardCreate, update: cardUpdate, remove: cardDelete,
            members: cardMembersList, memberIds: cardMemberIds, forMember: cardsForMember
        },
        tx:         { list: txList, get: txGet, create: txCreate, update: txUpdate, remove: txDelete,
                      bulkImport: txBulkImport,
                      createInstallments: txCreateInstallments, previewInstallments,
                      firstDueDate, installmentDueDates,
                      aggregateByCategory: txAggregateByCategory, total: txTotal, balance: memberBalance },
        settlements: { list: settlementsList },
        tags:       { list: tagsList },
        transfers:  {
            list: transfersList, get: transferGet, create: transferCreate, update: transferUpdate, remove: transferDelete,
            backfillTx: async () => { if (backfillTransferTransactions()) await persist(); }
        },
        game: {
            seed: seedGamificationIfEmpty,
            homeHud, weekBoard, processMonthlyTop, MONTH_TOP_COINS, budgetProgress, familyStreak, onboardingStatus,
            getStats: getMemberStats, awardXp, buyReward, equipReward, unequipReward,
            rewardsList, inventoryList, loadoutList, loadoutAll,
            goalsList, goalCreate, goalContribute,
            missionsList, missionCreate, missionMarkDone, missionApprove, missionReject,
            challengesList, familySettingsGet, titleForLevel, levelFromXp,
            setMemberLinks, memberOfUser
        },
        // orcamento pessoal (privado por usuario, ou compartilhado com a familia)
        setCurrentUser,
        setViewerScope,
        personalBudget: {
            REWARD_COINS: PB_REWARD_COINS,
            monthKey: pbMonthKey, shiftMonth: pbShiftMonth,
            get: pbGet, listShared: pbListShared, save: pbSave, remove: pbDelete,
            evaluate: pbEvaluate, history: pbHistory, processRewards: pbProcessRewards
        },
        // util
        persist,
        // sync
        sync: { pull: syncPull, push: syncPush, full: syncFull, schedulePush: scheduleSyncPush, on: onSync }
    };
})(window);
