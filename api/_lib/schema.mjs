/**
 * Schema do Turso. Aplicado pelo script scripts/migrate.mjs.
 * Tabelas globais: users, sessions, magic_links, families, family_members, invites
 * Tabelas de dados (com family_id, updated_at, deleted_at para sync):
 *   members, categories, transactions, transaction_splits, tags, transaction_tags,
 *   transfers, credit_cards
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
    id          TEXT PRIMARY KEY,
    family_id   TEXT NOT NULL,
    name        TEXT NOT NULL,
    icon        TEXT,
    color       TEXT,
    created_at  INTEGER NOT NULL,
    updated_at  INTEGER NOT NULL,
    deleted_at  INTEGER,
    FOREIGN KEY (family_id) REFERENCES families(id)
);
CREATE INDEX IF NOT EXISTS idx_members_family ON members(family_id, updated_at);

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
    id              TEXT PRIMARY KEY,
    family_id       TEXT NOT NULL,
    from_member_id  TEXT NOT NULL,
    to_member_id    TEXT NOT NULL,
    amount          REAL NOT NULL,
    date            TEXT NOT NULL,
    comment         TEXT,
    created_at      INTEGER NOT NULL,
    updated_at      INTEGER NOT NULL,
    deleted_at      INTEGER,
    FOREIGN KEY (family_id) REFERENCES families(id)
);
CREATE INDEX IF NOT EXISTS idx_transfers_family ON transfers(family_id, updated_at);
`;

/** Lista das tabelas de dados sincronizaveis e suas colunas (para o sync). */
export const SYNC_TABLES = {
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

/** Colunas novas em tabelas ja existentes (migrate.mjs aplica via ALTER se faltarem). */
export const SCHEMA_ALTERS = [
    { table: 'transactions', column: 'credit_card_id',       ddl: 'TEXT' },
    { table: 'transactions', column: 'installment_group_id', ddl: 'TEXT' },
    { table: 'transactions', column: 'installment_number',   ddl: 'INTEGER' },
    { table: 'transactions', column: 'installment_count',    ddl: 'INTEGER' },
    { table: 'transactions', column: 'purchase_date',        ddl: 'TEXT' }
];

/** Indices que dependem de colunas adicionadas via ALTER — rodam depois dos ALTERs. */
export const SCHEMA_POST_INDEXES = [
    'CREATE INDEX IF NOT EXISTS idx_tx_card ON transactions(credit_card_id)',
    'CREATE INDEX IF NOT EXISTS idx_tx_install_grp ON transactions(installment_group_id)'
];
