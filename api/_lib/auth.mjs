/**
 * Sessoes, hash de senha, geracao de tokens e middleware de auth.
 */
import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { exec, one, batchRows } from './db.mjs';
import { parseCookies, setCookie, clearCookie, unauthorized, forbidden } from './http.mjs';

const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30;       // 30 dias
const MAGIC_TTL_MS   = 1000 * 60 * 15;                  // 15 minutos
const INVITE_TTL_MS  = 1000 * 60 * 60 * 24 * 7;         // 7 dias

export const TTL = {
    SESSION_MS: SESSION_TTL_MS,
    MAGIC_MS:   MAGIC_TTL_MS,
    INVITE_MS:  INVITE_TTL_MS
};

export const COOKIE_NAME = process.env.SESSION_COOKIE || 'fm_session';

/** Gera token aleatorio url-safe. */
export function randomToken(bytes) {
    return randomBytes(bytes || 32).toString('base64url');
}

/** Gera UUID curto para PKs. */
export function uid() {
    return randomBytes(9).toString('base64url');
}

export async function hashPassword(plain) {
    return bcrypt.hash(plain, 10);
}
export async function verifyPassword(plain, hash) {
    if (!hash) return false;
    return bcrypt.compare(plain, hash);
}

export async function createSession(userId, userAgent) {
    const token = randomToken(48);
    const now = Date.now();
    await exec(
        `INSERT INTO sessions(token, user_id, created_at, expires_at, user_agent) VALUES (?, ?, ?, ?, ?)`,
        [token, userId, now, now + SESSION_TTL_MS, userAgent || null]
    );
    return { token, expiresAt: now + SESSION_TTL_MS };
}

export async function destroySession(token) {
    if (!token) return;
    await exec(`DELETE FROM sessions WHERE token = ?`, [token]);
}

const SESSION_SQL =
    `SELECT s.token, s.user_id, s.expires_at, u.email, u.display_name
       FROM sessions s
       JOIN users u ON u.id = s.user_id
      WHERE s.token = ?`;

export async function getSessionUser(token) {
    if (!token) return null;
    return sessionRowToUser(await one(SESSION_SQL, [token]));
}

async function sessionRowToUser(row) {
    if (!row) return null;
    if (row.expires_at < Date.now()) {
        await destroySession(row.token);
        return null;
    }
    return {
        token: row.token,
        userId: row.user_id,
        email: row.email,
        displayName: row.display_name
    };
}

/** Le o cookie e retorna o usuario; se nao logado responde 401 e retorna null. */
export async function requireAuth(req, res) {
    const cookies = parseCookies(req);
    const token = cookies[COOKIE_NAME];
    const user = await getSessionUser(token);
    if (!user) {
        unauthorized(res, 'auth_required');
        return null;
    }
    return user;
}

/**
 * Como requireAuth, mas executa consultas extras na mesma ida ao banco.
 * extra(token) devolve [{ sql, args }]; essas consultas devem filtrar pela sessao
 * (JOIN sessions s ... WHERE s.token = ?), pois rodam antes da sessao ser validada.
 * Retorna { user, results } (um array de linhas por consulta extra) ou null (401 enviado).
 */
export async function requireAuthWith(req, res, extra) {
    const token = parseCookies(req)[COOKIE_NAME];
    if (!token) {
        unauthorized(res, 'auth_required');
        return null;
    }
    const [session, ...results] = await batchRows([{ sql: SESSION_SQL, args: [token] }, ...extra(token)]);
    const user = await sessionRowToUser(session[0]);
    if (!user) {
        unauthorized(res, 'auth_required');
        return null;
    }
    return { user, results };
}

export function setSessionCookie(res, token) {
    setCookie(res, COOKIE_NAME, token, {
        maxAge: SESSION_TTL_MS / 1000,
        httpOnly: true,
        secure: process.env.NODE_ENV !== 'development',
        sameSite: 'Lax',
        path: '/'
    });
}

export function clearSessionCookie(res) {
    clearCookie(res, COOKIE_NAME);
}

/** Garante que o usuario eh membro da familia (com role minimo). Retorna a row family_member ou null. */
export async function requireFamilyMember(userId, familyId, minRole) {
    const fm = await one(
        `SELECT * FROM family_members WHERE family_id = ? AND user_id = ?`,
        [familyId, userId]
    );
    if (!fm) return null;
    const order = { member: 0, admin: 1, owner: 2 };
    const need = order[minRole || 'member'];
    if (need == null) return fm;
    return order[fm.role] >= need ? fm : null;
}

export function ensureRole(res, fm, minRole) {
    if (!fm) { forbidden(res, 'sem_acesso_a_familia'); return false; }
    const order = { member: 0, admin: 1, owner: 2 };
    if (order[fm.role] < order[minRole || 'member']) {
        forbidden(res, 'permissao_insuficiente');
        return false;
    }
    return true;
}

export function isValidEmail(s) {
    return typeof s === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());
}
