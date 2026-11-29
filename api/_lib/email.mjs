/**
 * Envio de email.
 * Prioridade:
 *   1) SMTP (Gmail etc.) se SMTP_HOST + SMTP_USER + SMTP_PASS estiverem setados
 *   2) Resend se RESEND_API_KEY estiver setada
 *   3) Dry-run no console (dev)
 */
import { Resend } from 'resend';
import nodemailer from 'nodemailer';

let _resend = null;
let _smtp = null;

function getResend() {
    if (_resend) return _resend;
    const key = process.env.RESEND_API_KEY;
    if (!key) return null;
    _resend = new Resend(key);
    return _resend;
}

function getSmtp() {
    if (_smtp) return _smtp;
    const host = process.env.SMTP_HOST;
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;
    if (!host || !user || !pass) return null;
    const port = Number(process.env.SMTP_PORT || 587);
    const secure = String(process.env.SMTP_SECURE || '').toLowerCase() === 'true' || port === 465;
    _smtp = nodemailer.createTransport({
        host,
        port,
        secure,
        auth: { user, pass }
    });
    return _smtp;
}

function fromAddress() {
    return process.env.EMAIL_FROM
        || process.env.SMTP_FROM
        || process.env.RESEND_FROM
        || (process.env.SMTP_USER ? `FIN <${process.env.SMTP_USER}>` : 'FIN <onboarding@resend.dev>');
}

export async function sendEmail({ to, subject, html, text }) {
    const from = fromAddress();
    const smtp = getSmtp();
    if (smtp) {
        const info = await smtp.sendMail({ from, to, subject, html, text });
        return { ok: true, id: info.messageId, via: 'smtp' };
    }

    const r = getResend();
    if (!r) {
        console.log('\n[EMAIL DRY-RUN] Sem SMTP nem RESEND_API_KEY.');
        console.log('  to:', to);
        console.log('  subject:', subject);
        console.log('  text:', (text || '').slice(0, 500));
        console.log('  --- (configure SMTP_* ou RESEND_API_KEY)\n');
        return { ok: true, dryRun: true };
    }
    const out = await r.emails.send({ from, to, subject, html, text });
    if (out.error) throw new Error('email_falhou: ' + (out.error.message || JSON.stringify(out.error)));
    return { ok: true, id: out.data && out.data.id, via: 'resend' };
}

const APP_URL = () => (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');

export function magicLinkEmail(email, token) {
    const url = `${APP_URL()}/auth/magic/${token}`;
    return {
        to: email,
        subject: 'Seu link de acesso ao FIN',
        html: emailLayout({
            title: 'Entrar no FIN',
            preheader: 'Clique no botao abaixo para entrar.',
            body: `
                <p>Ola!</p>
                <p>Clique no botao abaixo para entrar no FIN. O link expira em 15 minutos.</p>
                <p style="text-align:center;margin:32px 0">
                    <a href="${url}" style="display:inline-block;background:#c6934b;color:#121418;text-decoration:none;font-weight:600;padding:14px 28px;border-radius:999px">Entrar no FIN</a>
                </p>
                <p style="color:#777;font-size:12px">Se nao foi voce que pediu, ignore este email.</p>
                <p style="color:#777;font-size:12px;word-break:break-all">Link: ${url}</p>
            `
        }),
        text: `Para entrar no FIN, abra:\n${url}\n\nO link expira em 15 minutos.`
    };
}

export function inviteEmail({ email, familyName, inviterName, token }) {
    const url = `${APP_URL()}/invite/${token}`;
    return {
        to: email,
        subject: `Voce foi convidado para a familia "${familyName}" no FIN`,
        html: emailLayout({
            title: 'Convite para o FIN',
            preheader: `${inviterName || 'Alguem'} convidou voce para a familia "${familyName}".`,
            body: `
                <p>Ola!</p>
                <p><strong>${escapeHtml(inviterName || 'Alguem')}</strong> convidou voce para participar da familia <strong>${escapeHtml(familyName)}</strong> no FIN.</p>
                <p>Clique no botao abaixo para aceitar. Voce vai criar uma conta (se ainda nao tiver) e ja vai entrar na familia automaticamente.</p>
                <p style="text-align:center;margin:32px 0">
                    <a href="${url}" style="display:inline-block;background:#c6934b;color:#121418;text-decoration:none;font-weight:600;padding:14px 28px;border-radius:999px">Aceitar convite</a>
                </p>
                <p style="color:#777;font-size:12px">O convite expira em 7 dias.</p>
                <p style="color:#777;font-size:12px;word-break:break-all">Link: ${url}</p>
            `
        }),
        text: `Voce foi convidado para a familia "${familyName}" no FIN. Aceite em:\n${url}\n\nO convite expira em 7 dias.`
    };
}

function emailLayout({ title, preheader, body }) {
    return `<!doctype html>
<html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;background:#eef0f3;font-family:Outfit,Segoe UI,sans-serif">
  <span style="display:none;max-height:0;overflow:hidden">${escapeHtml(preheader || '')}</span>
  <div style="max-width:520px;margin:0 auto;padding:24px">
    <div style="background:#121418;color:#ffffff;border-radius:18px;padding:22px 18px">
      <div style="font-weight:700;font-size:18px">FIN</div>
      <div style="opacity:.7;font-size:12px">Gestao financeira familiar</div>
    </div>
    <div style="background:#fff;color:#121418;border-radius:18px;padding:24px;margin-top:12px;line-height:1.5">
      ${body}
    </div>
    <div style="text-align:center;color:#999;font-size:11px;margin-top:14px">
      FIN - este email foi enviado automaticamente
    </div>
  </div>
</body></html>`;
}

function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, m => ({
        '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
    })[m]);
}
