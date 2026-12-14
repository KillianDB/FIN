/**
 * Schema do Turso. Aplicado pelo script scripts/migrate.mjs.
 * Tabelas globais: users, sessions, magic_links, families, family_members, invites
 * Tabelas de dados (com family_id, updated_at, deleted_at para sync):
 *   members, bank_accounts, categories, transactions, transaction_splits, tags, transaction_tags,
 *   transfers, credit_cards, credit_card_members, + gamificação (stats, xp, badges, rewards, goals, missions, challenges)
 */

export const SCHEMA = `
-- ===== Globais =====
CREATE TABLE IF NOT EXISTS users (
    id            TEXT PRIMARY KEY,
    email         TEXT UNIQUE NOT NULL,
    password_hash TEXT,
    display_name  TEXT,
    created_at    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
    token       TEXT PRIMARY KEY,
    user_id     TEXT NOT NULL,
    created_at  INTEGER NOT NULL,
    expires_at  INTEGER NOT NULL,
    user_agent  TEXT,
    FOREIGN KEY (user_id) REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS magic_links (
    token       TEXT PRIMARY KEY,
    email       TEXT NOT NULL,
    purpose     TEXT NOT NULL,         -- 'login' | 'signup' | 'invite'
    invite_id   TEXT,                  -- preenchido quando purpose='invite'
    created_at  INTEGER NOT NULL,
    expires_at  INTEGER NOT NULL,
    used_at     INTEGER
);
CREATE INDEX IF NOT EXISTS idx_magic_email ON magic_links(email);

CREATE TABLE IF NOT EXISTS families (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    owner_id    TEXT NOT NULL,
    created_at  INTEGER NOT NULL,
    updated_at  INTEGER NOT NULL,
    deleted_at  INTEGER,
    FOREIGN KEY (owner_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS family_members (
    family_id   TEXT NOT NULL,
    user_id     TEXT NOT NULL,
    role        TEXT NOT NULL,        -- 'owner' | 'admin' | 'member'
    member_id   TEXT,                 -- ID em members (vinculo opcional)
    joined_at   INTEGER NOT NULL,
    PRIMARY KEY (family_id, user_id),
    FOREIGN KEY (family_id) REFERENCES families(id),
    FOREIGN KEY (user_id)   REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_fmem_user ON family_members(user_id);

CREATE TABLE IF NOT EXISTS invites (
    id          TEXT PRIMARY KEY,
    family_id   TEXT NOT NULL,
    email       TEXT NOT NULL,
    invited_by  TEXT NOT NULL,
    role        TEXT NOT NULL DEFAULT 'member',
    member_id   TEXT,                 -- vinculo opcional ao member criado
    token       TEXT UNIQUE NOT NULL,
    created_at  INTEGER NOT NULL,
    expires_at  INTEGER NOT NULL,
    accepted_at INTEGER,
    revoked_at  INTEGER,
    FOREIGN KEY (family_id)  REFERENCES families(id),
    FOREIGN KEY (invited_by) REFERENCES users(id)
);
CREATE INDEX IF NOT EXISTS idx_invites_family ON invites(family_id);
CREATE INDEX IF NOT EXISTS idx_invites_email  ON invites(email);

-- ===== Dados por familia (com family_id, updated_at e deleted_at p/ sync LWW) =====

CREATE TABLE IF NOT EXISTS members (
    id                TEXT PRIMARY KEY,
    family_id         TEXT NOT NULL,
    name              TEXT NOT NULL,
    icon              TEXT,
    color             TEXT,
    avatar            TEXT, -- data URL JPEG comprimido (foto/avatar gerado)
    kind              TEXT NOT NULL DEFAULT 'adult', -- adult | teen | child
    login_enabled     INTEGER NOT NULL DEFAULT 1,
    allowance_amount  REAL,
    allowance_day     INTEGER,
    default_split_percent REAL, -- % padrao ao dividir despesa por percentual
    created_at        INTEGER NOT NULL,
    updated_at        INTEGER NOT NULL,
    deleted_at        INTEGER,
    FOREIGN KEY (family_id) REFERENCES families(id)
);
CREATE INDEX IF NOT EXISTS idx_members_family ON members(family_id, updated_at);

CREATE TABLE IF NOT EXISTS bank_accounts (
    id                    TEXT PRIMARY KEY,
    family_id             TEXT NOT NULL,
    member_id             TEXT NOT NULL,
    name                  TEXT NOT NULL,
    icon                  TEXT,
    color                 TEXT,
    kind                  TEXT NOT NULL DEFAULT 'bank', -- bank | asset (investimento)
    parent_account_id     TEXT,
    asset_type            TEXT,
    initial_balance       REAL,
    initial_balance_date  TEXT,
    created_at            INTEGER NOT NULL,
    updated_at            INTEGER NOT NULL,
    deleted_at            INTEGER,
    FOREIGN KEY (family_id) REFERENCES families(id)
);
CREATE INDEX IF NOT EXISTS idx_bank_accounts_family ON bank_accounts(family_id, updated_at);
CREATE INDEX IF NOT EXISTS idx_bank_accounts_member ON bank_accounts(member_id);

CREATE TABLE IF NOT EXISTS categories (
    id          TEXT PRIMARY KEY,
    family_id   TEXT NOT NULL,
    name        TEXT NOT NULL,
    type        TEXT NOT NULL CHECK(type IN ('expense','income')),
    icon        TEXT,
    color       TEXT,
    budget      REAL,
    sort_order  INTEGER DEFAULT 0,
    created_at  INTEGER NOT NULL,
    updated_at  INTEGER NOT NULL,
    deleted_at  INTEGER,
    FOREIGN KEY (family_id) REFERENCES families(id)
);
CREATE INDEX IF NOT EXISTS idx_categories_family ON categories(family_id, updated_at);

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
    deleted_at           INTEGER,
    FOREIGN KEY (family_id) REFERENCES families(id)
);
CREATE INDEX IF NOT EXISTS idx_tx_family       ON transactions(family_id, updated_at);
CREATE INDEX IF NOT EXISTS idx_tx_family_date  ON transactions(family_id, date);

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
    deleted_at   INTEGER,
    FOREIGN KEY (family_id) REFERENCES families(id)
);
CREATE INDEX IF NOT EXISTS idx_cards_family ON credit_cards(family_id, updated_at);

CREATE TABLE IF NOT EXISTS credit_card_members (
    id              TEXT PRIMARY KEY,
    family_id       TEXT NOT NULL,
    credit_card_id  TEXT NOT NULL,
    member_id       TEXT NOT NULL,
    updated_at      INTEGER NOT NULL,
    deleted_at      INTEGER,
    UNIQUE (credit_card_id, member_id),
    FOREIGN KEY (family_id) REFERENCES families(id)
);
CREATE INDEX IF NOT EXISTS idx_card_mem_family ON credit_card_members(family_id, updated_at);
CREATE INDEX IF NOT EXISTS idx_card_mem_card   ON credit_card_members(credit_card_id);
CREATE INDEX IF NOT EXISTS idx_card_mem_member ON credit_card_members(member_id);

CREATE TABLE IF NOT EXISTS transaction_splits (
    id              TEXT PRIMARY KEY,
    family_id       TEXT NOT NULL,
    transaction_id  TEXT NOT NULL,
    member_id       TEXT NOT NULL,
    share           REAL NOT NULL,
    percent         REAL,
    updated_at      INTEGER NOT NULL,
    deleted_at      INTEGER,
    FOREIGN KEY (family_id) REFERENCES families(id)
);
CREATE INDEX IF NOT EXISTS idx_splits_family ON transaction_splits(family_id, updated_at);
CREATE INDEX IF NOT EXISTS idx_splits_tx     ON transaction_splits(transaction_id);

CREATE TABLE IF NOT EXISTS tags (
    id          TEXT PRIMARY KEY,
    family_id   TEXT NOT NULL,
    name        TEXT NOT NULL,
    updated_at  INTEGER NOT NULL,
    deleted_at  INTEGER,
    UNIQUE (family_id, name),
    FOREIGN KEY (family_id) REFERENCES families(id)
);

CREATE TABLE IF NOT EXISTS transaction_tags (
    id              TEXT PRIMARY KEY,
    family_id       TEXT NOT NULL,
    transaction_id  TEXT NOT NULL,
    tag_id          TEXT NOT NULL,
    updated_at      INTEGER NOT NULL,
    deleted_at      INTEGER,
    UNIQUE (transaction_id, tag_id),
    FOREIGN KEY (family_id) REFERENCES families(id)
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
    deleted_at       INTEGER,
    FOREIGN KEY (family_id) REFERENCES families(id)
);
CREATE INDEX IF NOT EXISTS idx_transfers_family ON transfers(family_id, updated_at);

-- ===== Gamificação =====

CREATE TABLE IF NOT EXISTS family_settings (
    id                  TEXT PRIMARY KEY,
    family_id           TEXT NOT NULL,
    gamification_mode   TEXT NOT NULL DEFAULT 'coop_board', -- coop_only | coop_board
    mascot_stage        INTEGER NOT NULL DEFAULT 0,
    updated_at          INTEGER NOT NULL,
    deleted_at          INTEGER,
    FOREIGN KEY (family_id) REFERENCES families(id)
);
CREATE INDEX IF NOT EXISTS idx_fset_family ON family_settings(family_id, updated_at);

CREATE TABLE IF NOT EXISTS member_stats (
    id              TEXT PRIMARY KEY,
    family_id       TEXT NOT NULL,
    member_id       TEXT NOT NULL,
    xp              INTEGER NOT NULL DEFAULT 0,
    level           INTEGER NOT NULL DEFAULT 1,
    coins           INTEGER NOT NULL DEFAULT 0,
    streak_current  INTEGER NOT NULL DEFAULT 0,
    streak_best     INTEGER NOT NULL DEFAULT 0,
    week_points     INTEGER NOT NULL DEFAULT 0,
    week_key        TEXT,
    updated_at      INTEGER NOT NULL,
    deleted_at      INTEGER,
    FOREIGN KEY (family_id) REFERENCES families(id)
);
CREATE INDEX IF NOT EXISTS idx_mstats_family ON member_stats(family_id, updated_at);
CREATE INDEX IF NOT EXISTS idx_mstats_member ON member_stats(member_id);

CREATE TABLE IF NOT EXISTS xp_events (
    id          TEXT PRIMARY KEY,
    family_id   TEXT NOT NULL,
    member_id   TEXT NOT NULL,
    source      TEXT NOT NULL,
    ref_id      TEXT,
    points      INTEGER NOT NULL DEFAULT 0,
    coins       INTEGER NOT NULL DEFAULT 0,
    date        TEXT NOT NULL,
    created_at  INTEGER NOT NULL,
    updated_at  INTEGER NOT NULL,
    deleted_at  INTEGER,
    FOREIGN KEY (family_id) REFERENCES families(id)
);
CREATE INDEX IF NOT EXISTS idx_xpe_family ON xp_events(family_id, updated_at);
CREATE INDEX IF NOT EXISTS idx_xpe_dedup ON xp_events(family_id, member_id, source, ref_id);

CREATE TABLE IF NOT EXISTS badges (
    id          TEXT PRIMARY KEY,
    family_id   TEXT NOT NULL,
    code        TEXT NOT NULL,
    title       TEXT NOT NULL,
    icon        TEXT,
    rule_hint   TEXT,
    updated_at  INTEGER NOT NULL,
    deleted_at  INTEGER,
    FOREIGN KEY (family_id) REFERENCES families(id)
);
CREATE INDEX IF NOT EXISTS idx_badges_family ON badges(family_id, updated_at);

CREATE TABLE IF NOT EXISTS member_badges (
    id          TEXT PRIMARY KEY,
    family_id   TEXT NOT NULL,
    member_id   TEXT NOT NULL,
    badge_code  TEXT NOT NULL,
    earned_at   INTEGER NOT NULL,
    updated_at  INTEGER NOT NULL,
    deleted_at  INTEGER,
    FOREIGN KEY (family_id) REFERENCES families(id)
);
CREATE INDEX IF NOT EXISTS idx_mbadges_family ON member_badges(family_id, updated_at);

CREATE TABLE IF NOT EXISTS reward_catalog (
    id           TEXT PRIMARY KEY,
    family_id    TEXT NOT NULL,
    code         TEXT NOT NULL,
    kind         TEXT NOT NULL, -- frame | title | accent | mascot_acc | goal_skin | celebration | sticker
    title        TEXT NOT NULL,
    cost_coins   INTEGER NOT NULL DEFAULT 0,
    min_level    INTEGER NOT NULL DEFAULT 1,
    unlock_rule  TEXT,
    payload      TEXT,
    sort_order   INTEGER DEFAULT 0,
    updated_at   INTEGER NOT NULL,
    deleted_at   INTEGER,
    FOREIGN KEY (family_id) REFERENCES families(id)
);
CREATE INDEX IF NOT EXISTS idx_rewards_family ON reward_catalog(family_id, updated_at);

CREATE TABLE IF NOT EXISTS member_inventory (
    id           TEXT PRIMARY KEY,
    family_id    TEXT NOT NULL,
    member_id    TEXT NOT NULL,
    reward_code  TEXT NOT NULL,
    source       TEXT NOT NULL DEFAULT 'shop', -- shop | badge | gift | challenge
    acquired_at  INTEGER NOT NULL,
    updated_at   INTEGER NOT NULL,
    deleted_at   INTEGER,
    FOREIGN KEY (family_id) REFERENCES families(id)
);
CREATE INDEX IF NOT EXISTS idx_inv_family ON member_inventory(family_id, updated_at);

CREATE TABLE IF NOT EXISTS member_loadout (
    id           TEXT PRIMARY KEY,
    family_id    TEXT NOT NULL,
    member_id    TEXT NOT NULL,
    slot         TEXT NOT NULL, -- avatar_frame | title | accent | mascot | goal_skin | celebration
    reward_code  TEXT,
    updated_at   INTEGER NOT NULL,
    deleted_at   INTEGER,
    FOREIGN KEY (family_id) REFERENCES families(id)
);
CREATE INDEX IF NOT EXISTS idx_loadout_family ON member_loadout(family_id, updated_at);

CREATE TABLE IF NOT EXISTS goals (
    id              TEXT PRIMARY KEY,
    family_id       TEXT NOT NULL,
    title           TEXT NOT NULL,
    target_amount   REAL NOT NULL,
    current_amount  REAL NOT NULL DEFAULT 0,
    member_id       TEXT,
    deadline        TEXT,
    status          TEXT NOT NULL DEFAULT 'open', -- open | done | archived
    created_at      INTEGER NOT NULL,
    updated_at      INTEGER NOT NULL,
    deleted_at      INTEGER,
    FOREIGN KEY (family_id) REFERENCES families(id)
);
CREATE INDEX IF NOT EXISTS idx_goals_family ON goals(family_id, updated_at);

CREATE TABLE IF NOT EXISTS goal_contributions (
    id              TEXT PRIMARY KEY,
    family_id       TEXT NOT NULL,
    goal_id         TEXT NOT NULL,
    member_id       TEXT,
    amount          REAL NOT NULL,
    date            TEXT NOT NULL,
    comment         TEXT,
    transfer_id     TEXT,
    created_at      INTEGER NOT NULL,
    updated_at      INTEGER NOT NULL,
    deleted_at      INTEGER,
    FOREIGN KEY (family_id) REFERENCES families(id)
);
CREATE INDEX IF NOT EXISTS idx_gcontrib_family ON goal_contributions(family_id, updated_at);

CREATE TABLE IF NOT EXISTS missions (
    id                  TEXT PRIMARY KEY,
    family_id           TEXT NOT NULL,
    title               TEXT NOT NULL,
    description         TEXT,
    xp_reward           INTEGER NOT NULL DEFAULT 15,
    coins_reward        INTEGER NOT NULL DEFAULT 5,
    money_reward        REAL,
    reward_code         TEXT,
    assigned_member_id  TEXT NOT NULL,
    created_by_user_id  TEXT,
    status              TEXT NOT NULL DEFAULT 'open', -- open | done_pending | approved | rejected
    due_date            TEXT,
    created_at          INTEGER NOT NULL,
    updated_at          INTEGER NOT NULL,
    deleted_at          INTEGER,
    FOREIGN KEY (family_id) REFERENCES families(id)
);
CREATE INDEX IF NOT EXISTS idx_missions_family ON missions(family_id, updated_at);

CREATE TABLE IF NOT EXISTS family_challenges (
    id              TEXT PRIMARY KEY,
    family_id       TEXT NOT NULL,
    code            TEXT NOT NULL,
    title           TEXT NOT NULL,
    description     TEXT,
    target_value    INTEGER NOT NULL DEFAULT 7,
    progress_value  INTEGER NOT NULL DEFAULT 0,
    status          TEXT NOT NULL DEFAULT 'active', -- active | completed | archived
    starts_on       TEXT,
    ends_on         TEXT,
    reward_code     TEXT,
    created_at      INTEGER NOT NULL,
    updated_at      INTEGER NOT NULL,
    deleted_at      INTEGER,
    FOREIGN KEY (family_id) REFERENCES families(id)
);
CREATE INDEX IF NOT EXISTS idx_fchal_family ON family_challenges(family_id, updated_at);

-- ===== Orcamento pessoal =====
-- PRIVACIDADE: estas duas tabelas NAO seguem a regra "toda a familia ve tudo".
-- O /api/sync so entrega linhas com owner_user_id = usuario logado ou visibility = 'family'.
-- Um orcamento por usuario por familia (monthly_income = quanto ganha por mes).

CREATE TABLE IF NOT EXISTS personal_budgets (
    id              TEXT PRIMARY KEY,
    family_id       TEXT NOT NULL,
    owner_user_id   TEXT NOT NULL,
    member_id       TEXT NOT NULL,
    monthly_income  REAL NOT NULL DEFAULT 0,
    visibility      TEXT NOT NULL DEFAULT 'private' CHECK(visibility IN ('private','family')),
    start_month     TEXT,                 -- 'YYYY-MM' do primeiro mes que vale para o premio
    created_at      INTEGER NOT NULL,
    updated_at      INTEGER NOT NULL,
    deleted_at      INTEGER,
    FOREIGN KEY (family_id) REFERENCES families(id)
);
CREATE INDEX IF NOT EXISTS idx_pbudgets_family ON personal_budgets(family_id, updated_at);
CREATE INDEX IF NOT EXISTS idx_pbudgets_owner  ON personal_budgets(owner_user_id);

CREATE TABLE IF NOT EXISTS personal_budget_items (
    id              TEXT PRIMARY KEY,
    family_id       TEXT NOT NULL,
    budget_id       TEXT NOT NULL,
    owner_user_id   TEXT NOT NULL,
    category_id     TEXT NOT NULL,
    percent         REAL NOT NULL DEFAULT 0,
    visibility      TEXT NOT NULL DEFAULT 'private' CHECK(visibility IN ('private','family')),
    updated_at      INTEGER NOT NULL,
    deleted_at      INTEGER,
    FOREIGN KEY (family_id) REFERENCES families(id)
);
CREATE INDEX IF NOT EXISTS idx_pbitems_family ON personal_budget_items(family_id, updated_at);
CREATE INDEX IF NOT EXISTS idx_pbitems_budget ON personal_budget_items(budget_id);
`;

/** Lista das tabelas de dados sincronizaveis e suas colunas (para o sync). */
export const SYNC_TABLES = {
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

/**
 * Tabelas com privacidade por usuario (nao entregues a toda a familia).
 * `hidden` = valores de uma linha "tombstone" enviada a quem NAO pode ver o conteudo
 * (serve apenas para apagar copias locais quando o dono volta para "particular").
 */
export const PRIVATE_TABLES = {
    personal_budgets: {
        hidden: { owner_user_id: '', member_id: '', monthly_income: 0, visibility: 'private', start_month: null, created_at: 0 }
    },
    personal_budget_items: {
        hidden: { budget_id: '', owner_user_id: '', category_id: '', percent: 0, visibility: 'private' }
    }
};

/** Colunas novas em tabelas ja existentes (migrate.mjs aplica via ALTER se faltarem). */
export const SCHEMA_ALTERS = [
    { table: 'transactions', column: 'credit_card_id',       ddl: 'TEXT' },
    { table: 'transactions', column: 'installment_group_id', ddl: 'TEXT' },
    { table: 'transactions', column: 'installment_number',   ddl: 'INTEGER' },
    { table: 'transactions', column: 'installment_count',    ddl: 'INTEGER' },
    { table: 'transactions', column: 'purchase_date',        ddl: 'TEXT' },
    { table: 'transactions', column: 'created_by_user_id',   ddl: 'TEXT' },
    { table: 'transactions', column: 'account_id',           ddl: 'TEXT' },
    { table: 'transactions', column: 'transfer_id',          ddl: 'TEXT' },
    { table: 'transfers',    column: 'from_account_id',      ddl: 'TEXT' },
    { table: 'transfers',    column: 'to_account_id',        ddl: 'TEXT' },
    { table: 'bank_accounts', column: 'initial_balance',     ddl: 'REAL' },
    { table: 'bank_accounts', column: 'initial_balance_date', ddl: 'TEXT' },
    { table: 'bank_accounts', column: 'kind',                ddl: "TEXT NOT NULL DEFAULT 'bank'" },
    { table: 'bank_accounts', column: 'parent_account_id',   ddl: 'TEXT' },
    { table: 'bank_accounts', column: 'asset_type',          ddl: 'TEXT' },
    { table: 'members',      column: 'kind',                ddl: "TEXT NOT NULL DEFAULT 'adult'" },
    { table: 'members',      column: 'login_enabled',       ddl: 'INTEGER NOT NULL DEFAULT 1' },
    { table: 'members',      column: 'allowance_amount',    ddl: 'REAL' },
    { table: 'members',      column: 'allowance_day',       ddl: 'INTEGER' },
    { table: 'members',      column: 'avatar',              ddl: 'TEXT' },
    { table: 'members',      column: 'default_split_percent', ddl: 'REAL' },
    // Hora (do servidor) em que a linha foi gravada aqui. O pull filtra por ela, e nao por
    // updated_at (relogio do aparelho), para nao perder linhas que chegam atrasadas.
    ...Object.keys(SYNC_TABLES).map(table => ({ table, column: 'synced_at', ddl: 'INTEGER' }))
];

/** Indices que dependem de colunas adicionadas via ALTER — rodam depois dos ALTERs. */
export const SCHEMA_POST_INDEXES = [
    'CREATE INDEX IF NOT EXISTS idx_tx_card ON transactions(credit_card_id)',
    'CREATE INDEX IF NOT EXISTS idx_tx_install_grp ON transactions(installment_group_id)',
    'CREATE INDEX IF NOT EXISTS idx_tx_account ON transactions(account_id)',
    'CREATE INDEX IF NOT EXISTS idx_tr_from_account ON transfers(from_account_id)',
    'CREATE INDEX IF NOT EXISTS idx_tr_to_account ON transfers(to_account_id)',
    ...Object.keys(SYNC_TABLES).map(t => `CREATE INDEX IF NOT EXISTS idx_${t}_synced ON ${t}(family_id, synced_at)`)
];

/**
 * Backfills idempotentes apos ALTER/CREATE.
 * Membros existentes sem kind (ou kind vazio) viram adulto.
 */
export const SCHEMA_BACKFILLS = [
    `UPDATE members SET kind = 'adult' WHERE kind IS NULL OR TRIM(kind) = ''`,
    `UPDATE members SET login_enabled = 1 WHERE login_enabled IS NULL`,
    ...Object.keys(SYNC_TABLES).map(t => `UPDATE ${t} SET synced_at = updated_at WHERE synced_at IS NULL`)
];
