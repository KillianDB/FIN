/**
 * POST /api/auth/magic-link
 *   body: { email }
 * Cria token magico e dispara email com link /auth/magic/:token.
 * Sempre responde 200 (nao revela se email existe), exceto erros validacao.
 */
import { exec, one } from '../_lib/db.mjs';
import { uid, randomToken, TTL, isValidEmail } from '../_lib/auth.mjs';
import { sendEmail, magicLinkEmail } from '../_lib/email.mjs';
import { readJson, badRequest, ok, serverError } from '../_lib/http.mjs';

export default async function handler(req, res) {
    if (req.method !== 'POST') return badRequest(res, 'metodo_invalido');
    try {
        const { email } = await readJson(req);
        if (!isValidEmail(email)) return badRequest(res, 'email_invalido');
        const e = email.toLowerCase().trim();

        let user = await one(`SELECT id FROM users WHERE email = ?`, [e]);
        let purpose = 'login';
        if (!user) {
            // signup-on-magic: criamos usuario sem senha quando ele clicar
            purpose = 'signup';
        }

        const token = randomToken(32);
        const now = Date.now();
        await exec(
            `INSERT INTO magic_links(token,email,purpose,created_at,expires_at) VALUES(?,?,?,?,?)`,
            [token, e, purpose, now, now + TTL.MAGIC_MS]
        );

        try {
            await sendEmail(magicLinkEmail(e, token));
        } catch (err) {
            console.error('Falha ao enviar magic link:', err);
            // continua e devolve 200 para nao vazar info; em dev o email cai como dry-run
        }
        return ok(res, { ok: true });
    } catch (e) {
        return serverError(res, e);
    }
}
